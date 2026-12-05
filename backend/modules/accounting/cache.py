"""
Pre-aggregated Balance Cache Service.
Inspired by high-speed desktop accounting architectures (DailySum)
and ERPNext composite indexing for sub-millisecond financial reports.
"""

from datetime import date
from decimal import Decimal
from typing import Dict, List, Optional
from uuid import UUID
from nomo.db import Session, select
from modules.accounting.models import DailyBalanceCache
from modules.tenants.models import Account


class BalanceCacheService:
    @staticmethod
    def record_movement(
        session: Session,
        tenant_id: UUID,
        account_id: UUID,
        entry_date: date,
        debit: Decimal,
        credit: Decimal,
    ) -> DailyBalanceCache:
        """
        Incrementally records a debit/credit movement on a given date for an account.
        """
        stmt = select(DailyBalanceCache).where(
            DailyBalanceCache.tenant_id == tenant_id,
            DailyBalanceCache.account_id == account_id,
            DailyBalanceCache.balance_date == entry_date,
        )
        record = session.exec(stmt).first()

        if not record:
            record = DailyBalanceCache(
                tenant_id=tenant_id,
                account_id=account_id,
                balance_date=entry_date,
                debit_total=debit,
                credit_total=credit,
                closing_balance=debit - credit,
            )
            session.add(record)
        else:
            record.debit_total += debit
            record.credit_total += credit
            record.closing_balance += (debit - credit)
            session.add(record)

        return record

    @staticmethod
    def get_account_net_balance(
        session: Session,
        tenant_id: UUID,
        account_id: UUID,
        as_of_date: Optional[date] = None,
    ) -> Decimal:
        """
        Fast O(1) balance computation using the cached daily buckets.
        Returns net balance: Positive = Debit balance, Negative = Credit balance.
        """
        query = select(DailyBalanceCache).where(
            DailyBalanceCache.tenant_id == tenant_id,
            DailyBalanceCache.account_id == account_id,
        )
        if as_of_date:
            query = query.where(DailyBalanceCache.balance_date <= as_of_date)

        records = session.exec(query).all()
        net = Decimal("0.00")
        for r in records:
            net += (r.debit_total - r.credit_total)
        return net

    @staticmethod
    def get_trial_balance(
        session: Session,
        tenant_id: UUID,
        as_of_date: Optional[date] = None,
    ) -> List[Dict]:
        """
        Generates a balanced Trial Balance across all active accounts.
        """
        accounts = session.exec(
            select(Account).where(
                Account.tenant_id == tenant_id,
                Account.is_active == True,
            )
        ).all()

        trial_balance = []
        for acc in accounts:
            net_bal = BalanceCacheService.get_account_net_balance(
                session, tenant_id, acc.id, as_of_date
            )
            debit = net_bal if net_bal > Decimal("0.00") else Decimal("0.00")
            credit = abs(net_bal) if net_bal < Decimal("0.00") else Decimal("0.00")

            if debit != Decimal("0.00") or credit != Decimal("0.00"):
                trial_balance.append({
                    "account_id": str(acc.id),
                    "code": acc.code,
                    "name": acc.name,
                    "account_type": acc.account_type,
                    "debit": float(debit),
                    "credit": float(credit),
                })

        return trial_balance
