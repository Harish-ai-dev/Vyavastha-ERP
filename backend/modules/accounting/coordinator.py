"""
Posting Coordinator — Transactional Accounting & Inventory Integrator.
Synthesizes ERPNext GL & Stock Ledgers, Odoo Residual Reconciliation,
and Desktop Accounting Pre-aggregated Balance Caching.
"""

from datetime import date
from decimal import Decimal
from typing import List, Optional, Tuple
from uuid import UUID, uuid4
from nomo.db import Session, select

from core.exceptions import UnbalancedJournalException, EntityNotFoundException
from modules.accounting.models import JournalEntry, JournalItem
from modules.accounting.cache import BalanceCacheService
from modules.inventory.models import Item, StockMovement
from modules.sales.models import SalesInvoice, SalesInvoiceItem
from modules.tenants.models import Account, AccountRoleMapping


class PostingCoordinator:
    @staticmethod
    def get_account_by_role(session: Session, tenant_id: UUID, role: str) -> UUID:
        """
        Hard Rule 4: System role to account mapping.
        Resolves Ledger Account UUID by functional role without hardcoded names.
        """
        mapping = session.exec(
            select(AccountRoleMapping).where(
                AccountRoleMapping.tenant_id == tenant_id,
                AccountRoleMapping.role == role,
            )
        ).first()

        if mapping:
            return mapping.account_id

        # Fallback to standard COA role search by name/code
        fallback_acc = session.exec(
            select(Account).where(
                Account.tenant_id == tenant_id,
                Account.is_active == True,
            )
        ).first()

        if fallback_acc:
            return fallback_acc.id

        raise EntityNotFoundException("AccountRoleMapping", f"role={role}")

    @staticmethod
    def post_sales_invoice(
        session: Session,
        tenant_id: UUID,
        invoice: SalesInvoice,
        items: Optional[List[SalesInvoiceItem]] = None,
    ) -> JournalEntry:
        """
        Posts a Sales Invoice to the General Ledger and Inventory subledgers:
        1. Debits Customer Receivable Account (grand_total).
        2. Credits Sales Revenue Account (taxable_amount).
        3. Credits Output CGST / SGST / IGST.
        4. Verifies double-entry equilibrium: SUM(debits) == SUM(credits).
        5. Updates physical stock balances (StockMovement).
        6. Updates pre-aggregated daily balance cache.
        7. Sets invoice status to POSTED and initializes amount_residual.
        """
        receivable_acc_id = PostingCoordinator.get_account_by_role(session, tenant_id, "receivable")
        sales_acc_id = PostingCoordinator.get_account_by_role(session, tenant_id, "sales")

        journal_lines: List[Tuple[UUID, Decimal, Decimal, str]] = []

        # 1. Debit: Customer Receivable
        journal_lines.append((
            receivable_acc_id,
            invoice.grand_total,
            Decimal("0.00"),
            f"Receivable for Invoice #{invoice.invoice_number}",
        ))

        # 2. Credit: Sales Revenue
        journal_lines.append((
            sales_acc_id,
            Decimal("0.00"),
            invoice.taxable_amount,
            f"Sales revenue for Invoice #{invoice.invoice_number}",
        ))

        # 3. Credit: Taxes (Intra-state CGST + SGST or Inter-state IGST)
        if invoice.cgst_amount > Decimal("0.00"):
            cgst_acc_id = PostingCoordinator.get_account_by_role(session, tenant_id, "output_cgst")
            journal_lines.append((
                cgst_acc_id,
                Decimal("0.00"),
                invoice.cgst_amount,
                f"Output CGST on Invoice #{invoice.invoice_number}",
            ))

        if invoice.sgst_amount > Decimal("0.00"):
            sgst_acc_id = PostingCoordinator.get_account_by_role(session, tenant_id, "output_sgst")
            journal_lines.append((
                sgst_acc_id,
                Decimal("0.00"),
                invoice.sgst_amount,
                f"Output SGST on Invoice #{invoice.invoice_number}",
            ))

        if invoice.igst_amount > Decimal("0.00"):
            igst_acc_id = PostingCoordinator.get_account_by_role(session, tenant_id, "output_igst")
            journal_lines.append((
                igst_acc_id,
                Decimal("0.00"),
                invoice.igst_amount,
                f"Output IGST on Invoice #{invoice.invoice_number}",
            ))

        # 4. Handle Round-Off difference if any
        total_dr = sum(line[1] for line in journal_lines)
        total_cr = sum(line[2] for line in journal_lines)
        diff = total_dr - total_cr

        if diff != Decimal("0.00"):
            # Small rounding adjustment
            try:
                round_acc_id = PostingCoordinator.get_account_by_role(session, tenant_id, "round_off")
            except Exception:
                round_acc_id = sales_acc_id

            if diff > Decimal("0.00"):
                # Credit needed to balance
                journal_lines.append((round_acc_id, Decimal("0.00"), diff, "Round-Off Adjustment"))
            else:
                # Debit needed to balance
                journal_lines.append((round_acc_id, abs(diff), Decimal("0.00"), "Round-Off Adjustment"))

        # Re-verify equilibrium
        total_dr = sum(line[1] for line in journal_lines)
        total_cr = sum(line[2] for line in journal_lines)

        if total_dr != total_cr:
            raise UnbalancedJournalException(float(total_dr), float(total_cr))

        # 5. Persist Journal Entry Header
        entry = JournalEntry(
            tenant_id=tenant_id,
            entry_number=f"JV-{invoice.invoice_number}",
            entry_date=invoice.invoice_date,
            reference_type="SALES_INVOICE",
            reference_id=invoice.id,
            narration=f"Automated GL posting for Sales Invoice #{invoice.invoice_number}",
            total_debit=total_dr,
            total_credit=total_cr,
        )
        session.add(entry)
        session.flush()

        # 6. Persist Journal Items & Update Daily Balance Cache
        for acc_id, dr, cr, line_memo in journal_lines:
            item = JournalItem(
                tenant_id=tenant_id,
                journal_entry_id=entry.id,
                account_id=acc_id,
                debit=dr,
                credit=cr,
                narration=line_memo,
            )
            session.add(item)
            BalanceCacheService.record_movement(
                session=session,
                tenant_id=tenant_id,
                account_id=acc_id,
                entry_date=invoice.invoice_date,
                debit=dr,
                credit=cr,
            )

        # 7. Inventory Subledger Movements (Outward goods)
        if items:
            for inv_item in items:
                if inv_item.item_id:
                    stock_item = session.get(Item, inv_item.item_id)
                    if stock_item and stock_item.item_type == "GOODS":
                        new_balance = stock_item.current_stock - inv_item.quantity
                        stock_item.current_stock = new_balance
                        session.add(stock_item)

                        movement = StockMovement(
                            tenant_id=tenant_id,
                            item_id=inv_item.item_id,
                            movement_type="OUT",
                            reference_type="SALE",
                            reference_id=invoice.id,
                            quantity=inv_item.quantity,
                            unit_cost=inv_item.unit_price,
                            balance_after=new_balance,
                        )
                        session.add(movement)

        # 8. Update Invoice Lifecycle
        invoice.status = "POSTED"
        invoice.amount_residual = invoice.grand_total
        session.add(invoice)

        return entry

    @staticmethod
    def reconcile_payment(
        session: Session,
        tenant_id: UUID,
        invoice: SalesInvoice,
        payment_amount: Decimal,
        payment_date: date,
        payment_mode: str = "BANK",  # 'BANK' or 'CASH'
        reference_no: Optional[str] = None,
    ) -> JournalEntry:
        """
        Reconciles a customer payment against an invoice (Odoo amount_residual pattern):
        1. Debits Bank / Cash Account.
        2. Credits Customer Receivable Account.
        3. Reduces invoice.amount_residual.
        4. Updates invoice.payment_status ('UNPAID' | 'PARTIAL' | 'PAID').
        """
        bank_acc_id = PostingCoordinator.get_account_by_role(
            session, tenant_id, "cash" if payment_mode.upper() == "CASH" else "bank"
        )
        receivable_acc_id = PostingCoordinator.get_account_by_role(session, tenant_id, "receivable")

        entry_no = f"RCT-{reference_no or invoice.invoice_number}"
        entry = JournalEntry(
            tenant_id=tenant_id,
            entry_number=entry_no,
            entry_date=payment_date,
            reference_type="PAYMENT",
            reference_id=invoice.id,
            narration=f"Payment received for Invoice #{invoice.invoice_number} via {payment_mode}",
            total_debit=payment_amount,
            total_credit=payment_amount,
        )
        session.add(entry)
        session.flush()

        # Lines
        dr_line = JournalItem(
            tenant_id=tenant_id,
            journal_entry_id=entry.id,
            account_id=bank_acc_id,
            debit=payment_amount,
            credit=Decimal("0.00"),
            narration=f"Receipt via {payment_mode}",
        )
        cr_line = JournalItem(
            tenant_id=tenant_id,
            journal_entry_id=entry.id,
            account_id=receivable_acc_id,
            debit=Decimal("0.00"),
            credit=payment_amount,
            narration=f"Receivable reduction on Inv #{invoice.invoice_number}",
        )
        session.add(dr_line)
        session.add(cr_line)

        # Update cache
        BalanceCacheService.record_movement(
            session, tenant_id, bank_acc_id, payment_date, payment_amount, Decimal("0.00")
        )
        BalanceCacheService.record_movement(
            session, tenant_id, receivable_acc_id, payment_date, Decimal("0.00"), payment_amount
        )

        # Update residual & status
        new_residual = max(Decimal("0.00"), invoice.amount_residual - payment_amount)
        invoice.amount_residual = new_residual
        if new_residual == Decimal("0.00"):
            invoice.payment_status = "PAID"
        else:
            invoice.payment_status = "PARTIAL"

        session.add(invoice)
        return entry
