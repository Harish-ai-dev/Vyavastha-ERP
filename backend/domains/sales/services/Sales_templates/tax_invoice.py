"""
tax_invoice.py - Merged Invoice Engine Phase 1, 2 & 3 Rebuild
"""
from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import Table, TableStyle, Paragraph, Spacer
from .context_parser import parse_sales_context

PAGE_W, PAGE_H = A4
MARGIN         = 4.4 * mm
UW             = PAGE_W - 2 * MARGIN

BLACK     = colors.black
RED_DARK  = colors.HexColor('#EE0000')
BLUE_LINK = colors.HexColor('#0563C1')

LINE_OUTER = 1.0
LINE_INNER = 1.0
LINE_INNER_TBL = 0.5

P0, P1, P2, P3, P4 = 0, 1, 2, 3, 4

_base = getSampleStyleSheet()['Normal']

def _s(name, font='Helvetica', size=8, leading=None, bold=False,
        color=BLACK, align=0, space_before=0, space_after=0, leftIndent=0, rightIndent=0):
    if 'Aptos' in font:
        fn = 'Helvetica-Bold' if bold else 'Helvetica'
    else:
        fn = ('Helvetica-Bold' if bold and font == 'Helvetica'
              else 'Times-Bold' if bold and 'Times' in font
              else font)
    return ParagraphStyle(
        name,
        parent      = _base,
        fontName    = fn,
        fontSize    = size,
        leading     = leading or (size + 2),
        textColor   = color,
        alignment   = align,
        spaceBefore = space_before,
        spaceAfter  = space_after,
        leftIndent  = leftIndent,
        rightIndent = rightIndent
    )

def tbl(data, col_widths, style_cmds, row_heights=None, repeatRows=0):
    kw = {}
    if row_heights: kw['rowHeights'] = row_heights
    if repeatRows: kw['repeatRows'] = repeatRows
    t = Table(data, colWidths=col_widths, **kw)
    t.setStyle(TableStyle(style_cmds))
    return t

class Header:
    def __init__(self):
        self.s_state_code_top = _s('StateCodeTop', font='Helvetica-Bold', size=8, align=0)
        self.s_tax_title_top  = _s('TaxTitleTop', font='Helvetica-Bold', size=16, align=1)
        self.s_copy_type_top  = _s('CopyTypeTop', font='Helvetica-Bold', size=8, align=2)

        self.s_gstin_top   = _s('GstinTop', font='Helvetica-Bold', size=9, align=0, space_after=0)
        self.s_company     = _s('Company', font='Aptos Black', size=28, leading=30, bold=True, color=RED_DARK, align=1, space_after=2)
        self.s_addr        = _s('Addr', font='Helvetica-Bold', size=11, align=1, space_after=2)
        self.s_tel_email   = _s('TelEmail', font='Helvetica-Bold', size=8, align=1)

        self.s_box_title   = _s('BoxTitle', font='Helvetica-Bold', size=11, align=0, space_after=2)
        self.s_box_title_cs= _s('BoxTitleCs', font='Helvetica-Bold', size=8.5, align=0, space_after=2)
        self.s_bt_name     = _s('BtName', font='Helvetica-Bold', size=11, align=0, leftIndent=6, space_after=1)
        self.s_bt_addr     = _s('BtAddr', font='Helvetica', size=11, leading=12, align=0, leftIndent=6, space_after=0)
        self.s_bt_gstin    = _s('BtGstin', font='Helvetica-Bold', size=11, align=0, space_before=0)

        self.s_meta_lbl    = _s('MetaLbl', font='Helvetica-Bold', size=10, align=0)
        self.s_meta_col    = _s('MetaCol', font='Helvetica-Bold', size=10, align=1)
        self.s_meta_val    = _s('MetaVal', font='Helvetica', size=10, align=0)

        self.s_irn         = _s('Irn', font='Helvetica-Bold', size=10, align=0)
        self.s_ack_no      = _s('AckNo', font='Helvetica-Bold', size=10, align=0)
        self.s_ack_date    = _s('AckDate', font='Helvetica-Bold', size=10, align=0)

    def build(self, ctx: dict):
        story = []
        comp = ctx['company']
        meta = ctx['meta']
        bt = ctx['billed_to']
        cs = ctx['consignee']
        oth = ctx['other']

        state_code   = comp['state_code']
        copy_type    = oth['copy_type']
        company_name = comp['name']
        gstin        = comp['gstin']
        address      = comp['address']
        tel          = comp['phone1']
        email        = comp['email']

        top_hdr = tbl(
            data=[[
                Paragraph(f'State Code : {state_code}' if state_code else 'State Code :', self.s_state_code_top),
                Paragraph('TAX INVOICE', self.s_tax_title_top),
                Paragraph(f'( {copy_type} )', self.s_copy_type_top),
            ]],
            col_widths=[UW * 0.25, UW * 0.50, UW * 0.25],
            style_cmds=[
                ('VALIGN', (0,0), (-1,-1), 'BOTTOM'),
                ('BOTTOMPADDING', (0,0), (-1,-1), P4),
                ('TOPPADDING', (0,0), (-1,-1), P0),
                ('LEFTPADDING', (0,0), (-1,-1), P0),
                ('RIGHTPADDING', (0,0), (-1,-1), P0),
            ]
        )
        story.append(top_hdr)

        main_body_data = []

        tel_email_html = f'TEL : {tel} | Email : <font color="{BLUE_LINK.hexval()}">{email}</font>' if email else f'TEL : {tel}'
        comp_cell = [
            Paragraph(f'GSTIN : {gstin}' if gstin else 'GSTIN :', self.s_gstin_top),
            Paragraph(company_name, self.s_company),
            Paragraph(address, self.s_addr),
            Paragraph(tel_email_html, self.s_tel_email),
            Spacer(1, 2)
        ]
        main_body_data.append([comp_cell])

        bt_name = bt['name']
        bt_addr_raw = bt['address']
        bt_addr_lines = [a.strip() for a in bt_addr_raw.split('\n') if a.strip()] if bt_addr_raw else []
        bt_state = bt['state_code']
        bt_gstin = bt['gstin']

        col_a_top = [
            Paragraph('Billed To :', self.s_box_title),
            Paragraph('%s' % bt_name, self.s_bt_name) if bt_name else None,
        ]
        for line in bt_addr_lines:
            col_a_top.append(Paragraph(line, self.s_bt_addr))
        col_a_top = [p for p in col_a_top if p is not None]

        col_a_bot = []
        if bt_state: col_a_bot.append(Paragraph('State Code : %s' % bt_state, self.s_bt_gstin))
        if bt_gstin: col_a_bot.append(Paragraph('GSTIN : %s' % bt_gstin, self.s_bt_gstin))

        col_b_top = [
            Paragraph('Details of Consignee Supplied :', self.s_box_title_cs),
            Paragraph('%s' % cs['name'], self.s_bt_name) if cs['name'] else None,
            Paragraph(cs['address'], self.s_bt_addr) if cs['address'] else None,
        ]
        col_b_top = [p for p in col_b_top if p is not None]

        col_b_bot = []
        if cs['state_code']: col_b_bot.append(Paragraph('State Code : %s' % cs['state_code'],  self.s_bt_gstin))
        if cs['gstin']:      col_b_bot.append(Paragraph('GSTIN : %s'      % cs['gstin'], self.s_bt_gstin))

        meta_fields = [
            (ctx.get('other', {}).get('doc_no_label', 'Invoice No.'), meta['invoice_no']),
            ('Dated',           meta['date']),
            ('Place of Supply', meta['place_of_supply']),
            ('Reverse Charge',  meta['reverse_charge']),
            ('Transport',       meta['transport']),
            ('Vehicle No.',     meta['vehicle_no']),
            ('E-Way Bill No.',  meta['eway_bill']),
            ('Mode Of Payment', meta['payment_mode']),
        ]
        
        meta_rows = [
            [Paragraph(k, self.s_meta_lbl), Paragraph(':', self.s_meta_col), Paragraph(v if v and str(v).strip() != '-' else '&nbsp;', self.s_meta_val)]
            for k, v in meta_fields
        ]
        
        cw_meta = UW * 0.41
        meta_inner = tbl(
            meta_rows,
            col_widths=[cw_meta * 0.48, cw_meta * 0.04, cw_meta * 0.48],
            style_cmds=[
                ('VALIGN',       (0,0), (-1,-1), 'TOP'),
                ('LEFTPADDING',  (0,0), (-1,-1), P0),
                ('RIGHTPADDING', (0,0), (-1,-1), P0),
                ('TOPPADDING',   (0,0), (-1,-1), P1),
                ('BOTTOMPADDING',(0,0), (-1,-1), P1),
            ]
        )

        row2_tbl = tbl(
            data=[
                [col_a_top, col_b_top, meta_inner],
                [col_a_bot, col_b_bot, '']
            ],
            col_widths=[UW * 0.32, UW * 0.28, UW * 0.40],
            style_cmds=[
                ('SPAN',         (2,0), (2,1)),
                ('VALIGN',       (0,0), (1,0), 'TOP'),
                ('VALIGN',       (0,1), (1,1), 'BOTTOM'),
                ('VALIGN',       (2,0), (2,1), 'TOP'),
                ('LEFTPADDING',  (0,0), (-1,-1), P2),
                ('RIGHTPADDING', (0,0), (-1,-1), P2),
                ('TOPPADDING',   (0,0), (-1,-1), P2),
                ('BOTTOMPADDING',(0,0), (-1,-1), P2),
                ('LINEBEFORE',   (1,0), (1,-1), LINE_INNER, BLACK),
                ('LINEBEFORE',   (2,0), (2,-1), LINE_INNER, BLACK),
            ]
        )
        main_body_data.append([row2_tbl])

        irn  = meta.get('irn',      '')
        ackn = meta.get('ack_no',   '')
        ackd = meta.get('ack_date', '')

        row3_tbl = tbl(
            data=[[
                Paragraph('IRN :', self.s_irn),
                Paragraph('Ack No :', self.s_ack_no),
                Paragraph('Ack Date :', self.s_ack_date),
            ]],
            col_widths=[UW * 0.45, UW * 0.30, UW * 0.25],
            style_cmds=[
                ('VALIGN',       (0,0), (-1,-1), 'MIDDLE'),
                ('LEFTPADDING',  (0,0), (-1,-1), P2),
                ('RIGHTPADDING', (0,0), (-1,-1), P2),
                ('TOPPADDING',   (0,0), (-1,-1), P2),
                ('BOTTOMPADDING',(0,0), (-1,-1), P2),
            ]
        )
        main_body_data.append([row3_tbl])

        main_tbl = tbl(
            data=main_body_data,
            col_widths=[UW],
            style_cmds=[
                ('BOX',          (0,0), (-1,-1), LINE_OUTER, BLACK),
                ('INNERGRID',    (0,0), (-1,-1), LINE_INNER, BLACK),
                ('LEFTPADDING',  (0,0), (-1,-1), P0),
                ('RIGHTPADDING', (0,0), (-1,-1), P0),
                ('TOPPADDING',   (0,0), (-1,-1), P0),
                ('BOTTOMPADDING',(0,0), (-1,-1), P0),
            ]
        )
        
        main_tbl._argW[0] = UW
        main_tbl.setStyle(TableStyle([
            ('LEFTPADDING',  (0,0), (0,0), P2),
            ('RIGHTPADDING', (0,0), (0,0), P2),
            ('TOPPADDING',   (0,0), (0,0), P2),
            ('BOTTOMPADDING',(0,0), (0,0), P2),
        ]))

        story.append(main_tbl)
        return story

class InvoiceTable:
    def __init__(self):
        self.t_hdr = _s('THdr', font='Helvetica-Bold', size=10, align=1)
        self.t_hdr_l = _s('THdrL', font='Helvetica-Bold', size=10, align=0, leftIndent=4)
        self.t_hdr_r = _s('THdrR', font='Helvetica-Bold', size=10, align=2, rightIndent=2)

    def build(self, ctx: dict):
        headers = [
            Paragraph('S.N.', self.t_hdr),
            Paragraph('Description of Goods', self.t_hdr_l),
            Paragraph('HSN<br/>CODE', self.t_hdr),
            Paragraph('Qty.', self.t_hdr),
            Paragraph('Unit', self.t_hdr),
            Paragraph('Price', self.t_hdr_r),
            Paragraph('CGST<br/>RATE', self.t_hdr_r),
            Paragraph('CGST<br/>Amount', self.t_hdr_r),
            Paragraph('SGST<br/>RATE', self.t_hdr_r),
            Paragraph('SGST<br/>Amount', self.t_hdr_r),
            Paragraph('Amount', self.t_hdr_r),
        ]

        col_widths = [
            UW * 0.05,  # SN
            UW * 0.25,  # Desc
            UW * 0.06,  # HSN
            UW * 0.04,  # Qty
            UW * 0.05,  # Unit
            UW * 0.09,  # Price
            UW * 0.07,  # CGST RATE
            UW * 0.09,  # CGST
            UW * 0.07,  # SGST RATE
            UW * 0.09,  # SGST
            UW * 0.14,  # Amount
        ]

        items_list = []
        items_data = ctx.get('items', [])
        
        def _f2(v):
            try:
                return f"{float(str(v).replace(',', '')):.2f}"
            except (ValueError, TypeError):
                return str(v)

        for i, itm in enumerate(items_data):
            desc = itm.get('desc', itm.get('description', ''))
            hsn = itm.get('hsn', itm.get('hsn_sac', ''))
            qty = str(itm.get('qty', 1))
            unit = itm.get('unit', 'Nos')
            rate = _f2(itm.get('rate', itm.get('unit_price', '0.00')))
            cgst_p = str(itm.get('cgst_p', '9%'))
            cgst_a = _f2(itm.get('cgst_a', itm.get('cgst_amount', '0.00')))
            sgst_p = str(itm.get('sgst_p', itm.get('cgst_p', '9%')))
            sgst_a = _f2(itm.get('sgst_a', itm.get('sgst_amount', '0.00')))
            igst_a_val = itm.get('igst_a', itm.get('igst_amount', '0.00'))
            try:
                q_val = float(str(qty).replace(',', ''))
                r_val = float(str(rate).replace(',', ''))
                c_val = float(str(cgst_a).replace(',', ''))
                s_val = float(str(sgst_a).replace(',', ''))
                i_val = float(str(igst_a_val).replace(',', ''))
                total = f"{(q_val * r_val) + c_val + s_val + i_val:.2f}"
            except (ValueError, TypeError):
                total = _f2(itm.get('total', itm.get('total_price', '0.00')))

            items_list.append([
                Paragraph(str(i+1), _s('TDataC', size=8.5, align=1)),
                Paragraph(desc, _s('TDataL', size=10, align=0, leftIndent=4)),
                Paragraph(hsn, _s('TDataC', size=8.5, align=1)),
                Paragraph(qty, _s('TDataC', size=8.5, align=1)),
                Paragraph(unit, _s('TDataC', size=8.5, align=1)),
                Paragraph(rate, _s('TDataR', size=8.5, align=2, rightIndent=2)),
                Paragraph(cgst_p, _s('TDataR', size=8.5, align=2, rightIndent=2)),
                Paragraph(cgst_a, _s('TDataR', size=8.5, align=2, rightIndent=2)),
                Paragraph(sgst_p, _s('TDataR', size=8.5, align=2, rightIndent=2)),
                Paragraph(sgst_a, _s('TDataR', size=8.5, align=2, rightIndent=2)),
                Paragraph(total, _s('TDataR', size=8.5, align=2, rightIndent=2)),
            ])
            
        FILLER = max(0, 19 - len(items_data))
        for _ in range(FILLER):
            items_list.append(['' for _ in col_widths])



        totals = ctx['totals']
        total_row = [
            Paragraph('Total', _s('TTotal', font='Helvetica-Bold', size=9.5, align=1)),
            '', '',
            Paragraph(str(totals.get('qty', '')), _s('TTotalC', font='Helvetica-Bold', size=9.5, align=1)),
            '', '', '',
            Paragraph(str(totals.get('cgst', '')), _s('TTotalR', font='Helvetica-Bold', size=9.5, align=2, rightIndent=2)),
            '',
            Paragraph(str(totals.get('sgst', '')), _s('TTotalR', font='Helvetica-Bold', size=9.5, align=2, rightIndent=2)),
            Paragraph(str(totals.get('total', '')), _s('TTotalR', font='Helvetica-Bold', size=9.5, align=2, rightIndent=2)),
        ]

        data = [headers] + items_list + [total_row]

        t = tbl(data, col_widths, [
            ('BOX',          (0,0), (-1,-1), LINE_OUTER, BLACK),
            ('LINEBELOW',    (0,0), (-1,0),  LINE_OUTER, BLACK),
            ('LINEBEFORE',   (1,0), (-1,-1), LINE_INNER_TBL, BLACK),
            ('LINEABOVE',    (0,-1), (-1,-1), LINE_OUTER, BLACK),
            ('SPAN',         (0,-1), (2,-1)),
            ('VALIGN',       (0,0), (-1,0),  'TOP'),
            ('VALIGN',       (0,1), (-1,-1), 'TOP'),
            ('LEFTPADDING',  (0,0), (-1,-1), P2),
            ('RIGHTPADDING', (0,0), (-1,-1), P2),
            ('TOPPADDING',   (0,0), (-1,-1),  1),
            ('BOTTOMPADDING',(0,0), (-1,-1),  1),
        ], repeatRows=1)
        
        return [t]

class Footer:
    def __init__(self):
        self.s_hdr8 = _s('THdr8', font='Helvetica', size=8, bold=True, align=1)
        self.s_hdr8_r = _s('THdr8R', font='Helvetica', size=8, bold=True, align=2, rightIndent=2)
        
        self.s_small_b = _s('SmB', font='Helvetica-Bold', size=10)
        self.s_small   = _s('Sm', font='Helvetica', size=10)
        self.s_small_r = _s('SmR', font='Helvetica', size=10, align=2, rightIndent=2)

    def build(self, ctx: dict):
        story = []
        
        items_data = ctx.get('items', [])
        hsn_summary = ctx.get('hsn_summary', [])
        
        if not hsn_summary and items_data:
            hmap = {}
            for itm in items_data:
                h = itm.get('hsn', itm.get('hsn_sac', '9983'))
                if h not in hmap:
                    hmap[h] = {'qty': 0, 'taxable': 0, 'cgst': 0, 'sgst': 0, 'total': 0, 'unit': itm.get('unit', 'Nos')}
                q = float(itm.get('qty', 1))
                r = float(itm.get('rate', itm.get('unit_price', 0)))
                hmap[h]['qty'] += q
                hmap[h]['taxable'] += (q * r)
                hmap[h]['cgst'] += float(itm.get('cgst_a', itm.get('cgst_amount', 0)))
                hmap[h]['sgst'] += float(itm.get('sgst_a', itm.get('sgst_amount', 0)))
                hmap[h]['total'] += float(itm.get('total', itm.get('total_price', 0)))
            for k, v in hmap.items():
                hsn_summary.append({
                    'hsn': k, 'rate': '18%', 'qty': f"{v['qty']:.2f}", 'unit': v['unit'],
                    'taxable': f"{v['taxable']:.2f}", 'cgst': f"{v['cgst']:.2f}",
                    'sgst': f"{v['sgst']:.2f}", 'total': f"{v['total']:.2f}"
                })
        hsn_cw = [UW*0.12, UW*0.10, UW*0.06, UW*0.06, UW*0.18, UW*0.16, UW*0.16, UW*0.16]
        hsn_hdr = [
            Paragraph('<u>HSN CODE</u>', self.s_hdr8),
            Paragraph('<u>TAX RATE</u>', self.s_hdr8),
            Paragraph('<u>QTY</u>', self.s_hdr8),
            Paragraph('<u>UNIT</u>', self.s_hdr8),
            Paragraph('<u>TAXABLE AMOUNT</u>', self.s_hdr8_r),
            Paragraph('<u>CGST AMOUNT</u>', self.s_hdr8_r),
            Paragraph('<u>SGST AMOUNT</u>', self.s_hdr8_r),
            Paragraph('<u>TOTAL AMOUNT</u>', self.s_hdr8_r)
        ]
        hsn_data = [hsn_hdr]
        
        for h in hsn_summary:
            hsn_data.append([
                Paragraph(str(h.get('hsn','')), _s('TDataC', size=8, align=1)),
                Paragraph(str(h.get('rate','')), _s('TDataC', size=8, align=1)),
                Paragraph(str(h.get('qty','')), _s('TDataC', size=8, align=1)),
                Paragraph(str(h.get('unit','')), _s('TDataC', size=8, align=1)),
                Paragraph(str(h.get('taxable','')), _s('TDataR', size=8, align=2, rightIndent=2)),
                Paragraph(str(h.get('cgst','')), _s('TDataR', size=8, align=2, rightIndent=2)),
                Paragraph(str(h.get('sgst','')), _s('TDataR', size=8, align=2, rightIndent=2)),
                Paragraph(str(h.get('total','')), _s('TDataR', size=8, align=2, rightIndent=2))
            ])
        if not hsn_summary:
            hsn_data.append(['']*8)
            
        hsn_data.append([''] * 8)
        
        hsn_tbl = tbl(hsn_data, col_widths=hsn_cw, style_cmds=[
            ('BOX', (0,0), (-1,-1), LINE_OUTER, BLACK),
            ('VALIGN', (0,0), (-1,-1), 'TOP'),
            ('LEFTPADDING', (0,0), (-1,-1), P2),
            ('RIGHTPADDING', (0,0), (-1,-1), P2),
            ('TOPPADDING', (0,0), (-1,-1), P2),
            ('BOTTOMPADDING', (0,0), (-1,-1), P2),
        ])

        totals = ctx.get('totals', {})
        amt_words = ctx.get('amount_in_words', totals.get('amount_in_words', ''))
        
        amt_len = len(amt_words)
        amt_size = 12
        if amt_len > 50:
            amt_size = 11
        if amt_len > 70:
            amt_size = 10
        if amt_len > 90:
            amt_size = 9
            
        amt_tbl = tbl(
            data=[[Paragraph(f'<b>Amount in Words :</b> {amt_words}', _s('AmtW', size=amt_size, align=0, leftIndent=4))]],
            col_widths=[UW],
            style_cmds=[
                ('BOX', (0,0), (-1,-1), LINE_OUTER, BLACK),
                ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
                ('LEFTPADDING', (0,0), (-1,-1), P0),
                ('RIGHTPADDING', (0,0), (-1,-1), P0),
                ('TOPPADDING', (0,0), (-1,-1), P2),
                ('BOTTOMPADDING', (0,0), (-1,-1), P2),
            ]
        )

        valid_banks = []
        for bank in ctx.get('company_banks', []):
            if bank.get('bank_name') or bank.get('account_number') or bank.get('ifsc'):
                valid_banks.append(bank)

        if len(valid_banks) == 1:
            val_style = _s('BankVal1', size=10)
            title_style = _s('BankTitle1', size=11, bold=True)
            spc = Spacer(1, 6)
        else:
            val_style = self.s_small
            title_style = self.s_small_b
            spc = Spacer(1, 2)

        bank_lines = [Paragraph('Bank Details :', title_style), spc]
        
        for idx, bank in enumerate(valid_banks):
            b_name = bank.get('bank_name', '')
            b_acc = bank.get('account_number', '')
            b_ifsc = bank.get('ifsc', '')
            
            if idx > 0:
                bank_lines.append(Spacer(1, 10))
                
            bank_lines.extend([
                Paragraph(f'<b>Bank Name :</b> {b_name}', val_style),
                Paragraph(f'<b>A/C No :</b> {b_acc}', val_style),
                Paragraph(f'<b>IFSC Code :</b> {b_ifsc}', val_style),
            ])
            
        if not valid_banks:
            bank_lines = [Paragraph('Bank Details :', self.s_small_b), Spacer(1, 1)]
        
        qr_lines = [Spacer(1, 1)]
        
        totals = ctx['totals']
        taxable_amt = totals['taxable']
        cgst_rate   = str(ctx.get('tax_breakup', {}).get('cgst_rate', '9%'))
        cgst_tax    = totals['cgst']
        sgst_rate   = str(ctx.get('tax_breakup', {}).get('sgst_rate', '9%'))
        sgst_tax    = totals['sgst']
        round_off   = totals['round_off']
        grand_total = totals['total']

        tax_cw2 = [UW*0.21, UW*0.19]
        c_blue = colors.HexColor('#003366')
        s_lbl_b = _s('SLblB', size=9, bold=True, align=2, rightIndent=4)
        s_lbl_n = _s('SLblN', size=9, align=2, rightIndent=4, color=colors.HexColor('#444444'))
        s_val_n = _s('SValN', size=10, align=2, rightIndent=2)
        s_val_b = _s('SValB', size=10, bold=True, align=2, rightIndent=2)
        
        running_total = float(str(taxable_amt).replace(',','')) if taxable_amt else 0.0
        
        tax_inner_data = [
            [Paragraph('<b>Total</b>', s_lbl_b), Paragraph(f"{running_total:,.2f}", s_val_b)]
        ]
        
        def add_charge(label, val_str):
            nonlocal running_total
            val = float(str(val_str).replace(',','')) if str(val_str).strip() not in ['', '-'] else 0.0
            if val == 0: return
            running_total += val
            tax_inner_data.append([Paragraph(label, s_lbl_n), Paragraph(f"{val:,.2f}", s_val_n)])
            
        igst = float(str(totals.get('igst', '0.00')).replace(',', ''))
        if igst > 0:
            add_charge(f"<b>Add : </b>IGST @ {ctx.get('tax_breakup', {}).get('igst_rate', '18%')}", igst)
        else:
            add_charge(f"<b>Add : </b>CGST @ {cgst_rate}", cgst_tax)
            add_charge(f"<b>Add : </b>SGST @ {sgst_rate}", sgst_tax)

        transport = totals.get('transport_charges', totals.get('transport', '0.00'))
        add_charge('<b>Add : </b>Transport', transport)
        
        adj = totals.get('adjustment', '0.00')
        add_charge('<b>Add : </b>Adjustment', adj)
            
        # Auto round off
        val_gt = round(running_total)
        auto_ro = val_gt - running_total
        
        if abs(auto_ro) > 0.005:
            lbl = '<b>Add : </b>Rounded Off (+)' if auto_ro > 0 else '<b>Less : </b>Rounded Off (-)'
            tax_inner_data.append([Paragraph(lbl, s_lbl_n), Paragraph(f"{abs(auto_ro):.2f}", s_val_n)])
            
        val_gt_str = f"{val_gt:,.2f}"
        
        # Dynamic sizing for large numbers (e.g. 10 Lakhs+)
        gt_size = 15
        rs_size = 14
        if len(val_gt_str) >= 11:
            gt_size = 13
            rs_size = 12
        if len(val_gt_str) >= 13:
            gt_size = 11
            rs_size = 11
            
        tax_inner_data.append([Paragraph('<b>Rs.</b>', _s('GTRs', size=rs_size, bold=True, align=2, rightIndent=4, color=BLACK)), 
                               Paragraph(val_gt_str, _s('GTVal', size=gt_size, bold=True, align=2, rightIndent=2, color=BLACK))])

        tax_inner = tbl(tax_inner_data, col_widths=tax_cw2, style_cmds=[
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
            ('LEFTPADDING', (0,0), (-1,-1), P0),
            ('RIGHTPADDING', (0,0), (-1,-1), P0),
            ('TOPPADDING', (0,0), (-1,-1), 2),
            ('BOTTOMPADDING', (0,0), (-1,-1), 2),
            ('LINEBEFORE', (1,0), (1,-1), LINE_INNER, BLACK),
            ('LINEABOVE', (1,-1), (1,-1), LINE_INNER, BLACK), 
            ('TOPPADDING', (0,-1), (-1,-1), 6),
            ('BOTTOMPADDING', (0,-1), (-1,-1), 6),
        ])
        
        bqt_tbl = tbl(
            data=[[bank_lines, qr_lines, tax_inner]],
            col_widths=[UW*0.40, UW*0.20, UW*0.40],
            style_cmds=[
                ('BOX', (0,0), (-1,-1), LINE_OUTER, BLACK),
                ('VALIGN', (0,0), (-1,-1), 'TOP'),
                ('LEFTPADDING', (0,0), (1,-1), P2),
                ('RIGHTPADDING', (0,0), (1,-1), P2),
                ('TOPPADDING', (0,0), (1,-1), P2),
                ('BOTTOMPADDING', (0,0), (1,-1), P2),
                ('LEFTPADDING', (2,0), (2,-1), 0),
                ('RIGHTPADDING', (2,0), (2,-1), 0),
                ('TOPPADDING', (2,0), (2,-1), 0),
                ('BOTTOMPADDING', (2,0), (2,-1), 0),
            ]
        )

        terms_lines = [
            Paragraph('Terms And Conditions', _s('TermsB', font='Helvetica-Bold', size=12)), Spacer(1, 2),
            Paragraph('1. Subject to local jurisdiction.', self.s_small),
            Paragraph('2. Goods once sold will not be taken back.', self.s_small),
            Paragraph('3. E. & O.E.', self.s_small),
            Paragraph('Customer Singh:', _s('CustSig', font='Helvetica-Bold', size=11, align=0, leftIndent=UW*0.325)),
        ]
        
        comp_name = ctx['company']['name']
        auth_name = ctx['other']['authorized_signatory']
        
        sig_lines = [
            Paragraph(f'FOR {comp_name}', _s('SigB', size=11, bold=True, align=2, rightIndent=2)),
            Spacer(1, 40),
            Paragraph(auth_name, _s('SigB2', size=11, bold=True, align=2, rightIndent=2)),
        ]
        
        ts_tbl = tbl(
            data=[[terms_lines, sig_lines]],
            col_widths=[UW*0.65, UW*0.35],
            style_cmds=[
                ('BOX', (0,0), (-1,-1), LINE_OUTER, BLACK),
                ('INNERGRID', (0,0), (-1,-1), LINE_INNER, BLACK),
                ('VALIGN', (0,0), (-1,-1), 'TOP'),
                ('LEFTPADDING', (0,0), (-1,-1), P2),
                ('RIGHTPADDING', (0,0), (-1,-1), P2),
                ('TOPPADDING', (0,0), (-1,-1), P2),
                ('BOTTOMPADDING', (0,0), (-1,-1), P2),
            ]
        )

        elements = []
        
        # 1. Bank Details / Tax Summary
        elements.append(bqt_tbl)
        
        # 2. HSN Table (Moved back to second)
        if hsn_tbl:
            elements.append(hsn_tbl)
        
        # 3. Amount in Words
        elements.append(amt_tbl)
        
        # 4. Terms and Signatures
        elements.append(ts_tbl)
        
        return elements

def build_tax_invoice_story(context, scale=1.0):
    story = []
    story.extend(Header().build(context))
    story.extend(InvoiceTable().build(context))
    story.extend(Footer().build(context))
    return story

def generate_pdf(raw_context: dict, template_config: dict = None) -> str:
    import sys
    import os
    import re
    from reportlab.platypus import BaseDocTemplate, PageTemplate, Frame
    from core.storage import resolve_company_output_file, get_dedicated_temp_file, mirror_to_root_output
    
    tc = template_config or {}
    context = parse_sales_context(raw_context)
    
    invoice_no = context['meta'].get('invoice_no') or raw_context.get('invoice_no', raw_context.get('invoice_number', 'INV'))
    safe_company = str(raw_context.get("company_name", "Enterprise")).strip()

    custom_out = tc.get("output_path")
    if custom_out:
        pdf_path = Path(str(custom_out)).resolve()
        pdf_path.parent.mkdir(parents=True, exist_ok=True)
        out_dir = pdf_path.parent
    else:
        clean_inv_filename = f"{str(invoice_no).replace('/', '_')}.pdf"
        pdf_path = resolve_company_output_file(safe_company, "Invoices", clean_inv_filename)
        out_dir = pdf_path.parent

    import uuid, shutil
    temp_final = get_dedicated_temp_file(prefix="tax_inv_", suffix=".pdf")

    doc = BaseDocTemplate(
        str(temp_final),
        pagesize=A4,
        leftMargin=MARGIN,
        rightMargin=MARGIN,
        topMargin=MARGIN,
        bottomMargin=MARGIN + 10*mm # extra room for page number
    )

    # 1. Build the repeating header and measure its exact height
    header_story = Header().build(context)
    HDR_HEIGHT = 0
    for f in header_story:
        _, h = f.wrap(doc.width, doc.height)
        HDR_HEIGHT += h

    # We use a trick: draw the complex Flowable header inside the onPage callback
    # so it repeats perfectly on every page of a massive invoice.
    def _on_page(canvas, doc):
        canvas.saveState()
        hdr_frame = Frame(doc.leftMargin, doc.pagesize[1] - doc.topMargin - HDR_HEIGHT, doc.width, HDR_HEIGHT, 
                          leftPadding=0, bottomPadding=0, rightPadding=0, topPadding=0, id='header_frame')
        fresh_header = Header().build(context)
        hdr_frame.addFromList(fresh_header, canvas)
        
        # Add Styled Powered by Vyavastha Pill
        b_text = context['other']['b_text']
        if "Vyavastha" in b_text:
            parts = b_text.split("Vyavastha", 1)
            text1 = parts[0]
            text2 = "Vyavastha" + parts[1]
        else:
            text1 = b_text
            text2 = ""
        
        f_size = 10.0
        w1 = canvas.stringWidth(text1, 'Helvetica', f_size) if text1 else 0
        w2 = canvas.stringWidth(text2, 'Helvetica-Bold', f_size) if text2 else 0
        
        has_text = bool(text1 or text2)
        bolt_w = 3.5*mm if has_text else 0
        total_w = bolt_w + w1 + w2 + (2*mm if has_text else 0)
        
        pill_w = total_w + 10*mm if has_text else 0
        pill_h = 6.5*mm
        pill_x = (doc.pagesize[0] - pill_w) / 2.0
        pill_y = 6*mm
        
        if has_text:
            # Main Pill
            canvas.setFillColor(colors.white)
            canvas.setStrokeColor(colors.HexColor("#E2E8F0"))
            canvas.setLineWidth(0.5)
            canvas.roundRect(pill_x, pill_y, pill_w, pill_h, radius=pill_h/2.0, fill=1, stroke=1)
            
            # Draw Lightning Bolt Icon
            canvas.saveState()
            bolt_x = pill_x + 4*mm
            bolt_y = pill_y + 1.2*mm
            canvas.translate(bolt_x, bolt_y)
            canvas.scale(0.85, 0.85)
            p = canvas.beginPath()
            p.moveTo(2.5*mm, 4.5*mm)
            p.lineTo(0.5*mm, 2*mm)
            p.lineTo(1.8*mm, 2*mm)
            p.lineTo(1*mm, 0)
            p.lineTo(3.5*mm, 2.5*mm)
            p.lineTo(2.2*mm, 2.5*mm)
            p.close()
            from reportlab.lib.colors import HexColor
            theme_color_hex = context['other']['theme_color']
            try:
                base_color = HexColor(theme_color_hex)
            except:
                base_color = HexColor('#000000')
            canvas.setFillColor(colors.HexColor('#8B5CF6'))
            canvas.drawPath(p, fill=1, stroke=0)
            canvas.restoreState()
            
            # Draw Text
            text_y = pill_y + 1.8*mm
            canvas.setFillColor(colors.HexColor("#000000"))
            
            if text1:
                canvas.setFont('Helvetica', f_size)
                canvas.drawString(bolt_x + 4.5*mm, text_y, text1)
                
            if text2:
                canvas.setFillColor(colors.HexColor("#FF0000"))
                canvas.setFont('Helvetica-Bold', f_size)
                canvas.drawString(bolt_x + 4.5*mm + w1, text_y, text2)
        
        canvas.restoreState()
    
    # Main frame for the items & footer. 
    # It must sit perfectly below the exact header height
    main_frame = Frame(
        doc.leftMargin, 
        doc.bottomMargin, 
        doc.width, 
        doc.pagesize[1] - doc.topMargin - doc.bottomMargin - HDR_HEIGHT, 
        leftPadding=0, bottomPadding=0, rightPadding=0, topPadding=0, id='main_frame'
    )
    
    template = PageTemplate(id='MassiveInvoice', frames=[main_frame], onPage=_on_page)
    doc.addPageTemplates([template])
    
    story = []
    # Only Items and Footer go into the main flowing story!
    # (The Header is drawn on every page by the onPage callback)
    story.extend(InvoiceTable().build(context))
    story.extend(Footer().build(context))
    
    doc.build(story)

    final_target = pdf_path
    try:
        shutil.copy2(str(temp_final), str(final_target))
    except (PermissionError, OSError):
        from datetime import datetime
        rev_stamp = datetime.now().strftime("%H%M%S")
        final_target = out_dir / f"{invoice_no.replace('/', '_')}_{rev_stamp}.pdf"
        try:
            shutil.copy2(str(temp_final), str(final_target))
        except Exception:
            final_target = temp_final

    if not custom_out:
        try:
            mirror_to_root_output(final_target, safe_company, "Invoices")
        except Exception:
            pass

    if temp_final.exists() and Path(final_target) != Path(temp_final):
        try:
            temp_final.unlink()
        except Exception:
            pass

    return Path(final_target)
