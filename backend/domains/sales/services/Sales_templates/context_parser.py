def parse_sales_context(ctx: dict) -> dict:
    """
    Normalizes a messy API payload (ctx) into a strictly typed, well-structured 
    dictionary so that all Sales templates use the exact same data mapping.
    """
    meta = ctx.get('meta', {})
    billed_to = ctx.get('billed_to', {})

    def val(k_meta, k_ctx_list, default=''):
        v = meta.get(k_meta)
        if not v:
            for k in k_ctx_list:
                v = ctx.get(k)
                if v:
                    break
        if not v:
            v = default
        if isinstance(v, str):
            v = v.strip()
            if not v:
                v = default
        return str(v)

    def num(v):
        try:
            return float(str(v).replace(',', ''))
        except:
            return 0.0

    raw_items = ctx.get('items', [])
    calc_qty = sum(num(i.get('qty', 1)) for i in raw_items)
    calc_taxable = sum(num(i.get('qty', 1)) * num(i.get('rate', i.get('unit_price', 0))) for i in raw_items)
    
    calc_cgst = sum(num(i.get('cgst_a', i.get('cgst_amount', 0))) for i in raw_items)
    calc_sgst = sum(num(i.get('sgst_a', i.get('sgst_amount', 0))) for i in raw_items)
    calc_igst = sum(num(i.get('igst_a', i.get('igst_amount', 0))) for i in raw_items)
    calc_total = sum(num(i.get('total', i.get('total_price', 0))) for i in raw_items)

    subtotal = num(ctx.get('subtotal', 0))
    if subtotal == 0 and calc_taxable > 0:
        subtotal = calc_taxable
        
    taxable = num(ctx.get('totals', {}).get('taxable', ctx.get('taxable', 0)))
    if taxable == 0:
        taxable = subtotal - num(ctx.get('discount', 0))

    cgst_val = num(ctx.get('totals', {}).get('cgst', ctx.get('cgst_amount', 0)))
    if cgst_val == 0: cgst_val = calc_cgst

    sgst_val = num(ctx.get('totals', {}).get('sgst', ctx.get('sgst_amount', 0)))
    if sgst_val == 0: sgst_val = calc_sgst

    igst_val = num(ctx.get('totals', {}).get('igst', ctx.get('igst_amount', 0)))
    if igst_val == 0: igst_val = calc_igst

    gross_val = num(ctx.get('totals', {}).get('total', ctx.get('gross_total', 0)))
    if gross_val == 0: gross_val = calc_total

    totals_dict = ctx.get('totals') if isinstance(ctx.get('totals'), dict) else {}
    transport_raw = ctx.get('transport')
    transport_dict = transport_raw if isinstance(transport_raw, dict) else {}
    adj_dict = ctx.get('adjustment') if isinstance(ctx.get('adjustment'), dict) else {}
    irn_raw = ctx.get('irn')
    irn_str = str(irn_raw.get('irn', '') if isinstance(irn_raw, dict) else (irn_raw or '')).strip()
    other_dict = ctx.get('other') if isinstance(ctx.get('other'), dict) else {}

    return {
        'company': {
            'name': str(ctx.get('company_name', '')).strip().upper(),
            'address': str(ctx.get('company_address', '')).strip(),
            'phone1': str(ctx.get('company_phone_1', ctx.get('company_phone', ''))).strip(),
            'phone2': str(ctx.get('company_phone_2', '')).strip(),
            'email': str(ctx.get('company_email_1', ctx.get('company_email', ''))).strip(),
            'gstin': str(ctx.get('company_gstin', ctx.get('company_gst_no', ''))).strip().upper(),
            'state_code': str(ctx.get('state_code', '')).strip(),
        },
        'meta': {
            'invoice_no': val('invoice_no', ['invoice_no', 'invoice_number'], '-'),
            'date': val('dated', ['invoice_date', 'date'], '-'),
            'place_of_supply': val('place_of_supply', ['place_of_supply'], '-'),
            'reverse_charge': val('reverse_charge', ['reverse_charge'], 'N'),
            'transport': str(transport_dict.get('mode', '')).strip() if transport_dict else val('transport', ['transport'], '-'),
            'vehicle_no': val('vehicle_no', ['vehicle_no'], '-'),
            'eway_bill': val('eway_bill', ['eway_bill_no', 'eway_bill'], '-'),
            'payment_mode': val('payment_mode', ['mode_of_payment', 'payment_mode'], '-'),
        },
        'billed_to': {
            'name': str(billed_to.get('name', ctx.get('client_name', ''))).strip(),
            'address': str(billed_to.get('address1', ctx.get('client_address', ''))).strip(),
            'state_code': str(billed_to.get('state_code', ctx.get('client_state_code', ''))).strip(),
            'gstin': str(billed_to.get('gstin', ctx.get('client_gst_no', ''))).strip(),
        },
        'consignee': {
            'name': str(billed_to.get('consignee_name', '')).strip(),
            'address': str(billed_to.get('consignee_addr', '')).strip(),
            'state_code': str(billed_to.get('consignee_state', '')).strip(),
            'gstin': str(billed_to.get('consignee_gstin', '')).strip(),
        },
        'bank': {
            'name': str(ctx.get('company_banks', [{'bank_name': ctx.get('bank_name', '')}])[0].get('bank_name', ctx.get('bank_name', ''))).strip() if ctx.get('company_banks') else str(ctx.get('bank_name', '')).strip(),
            'account_no': str(ctx.get('company_banks', [{'account_number': ctx.get('bank_account_no', ctx.get('bank_account', ''))}])[0].get('account_number', ctx.get('bank_account_no', ctx.get('bank_account', '')))).strip() if ctx.get('company_banks') else str(ctx.get('bank_account_no', ctx.get('bank_account', ''))).strip(),
            'ifsc': str(ctx.get('company_banks', [{'ifsc': ctx.get('bank_ifsc', '')}])[0].get('ifsc', ctx.get('bank_ifsc', ''))).strip() if ctx.get('company_banks') else str(ctx.get('bank_ifsc', '')).strip(),
            'branch': str(ctx.get('bank_branch', '')).strip(),
        },
        'company_banks': ctx.get('company_banks', []),
        'irn': {
            'irn': irn_str,
            'ack_no': str(ctx.get('ack_no', '')).strip(),
            'ack_date': str(ctx.get('ack_date', '')).strip(),
        },
        'totals': {
            'qty': f"{num(totals_dict.get('qty', ctx.get('qty', calc_qty))):.2f}",
            'taxable': f"{num(totals_dict.get('taxable', taxable)):.2f}",
            'cgst': f"{cgst_val:.2f}",
            'sgst': f"{sgst_val:.2f}",
            'igst': f"{igst_val:.2f}",
            'total': f"{gross_val:.2f}",
            'round_off': f"{num(totals_dict.get('round_off', ctx.get('round_off', 0))):.2f}",
            'transport_charges': f"{num(transport_dict.get('charges', ctx.get('transport_charges', 0))):.2f}",
            'adjustment': f"{num(adj_dict.get('amount', ctx.get('adjustment_amount', 0))):.2f}",
            'amount_in_words': str(totals_dict.get('amount_in_words', ctx.get('amount_in_words', ''))).strip(),
        },
        'other': {
            'narration': str(other_dict.get('narration', ctx.get('narration', ctx.get('remarks', '')))).strip(),
            'terms_conditions': str(other_dict.get('terms_conditions', ctx.get('terms_conditions', ''))).strip(),
            'copy_type': str(other_dict.get('copy_type', ctx.get('copy_type', 'Original for Recipient'))).strip(),
            'doc_no_label': str(other_dict.get('doc_no_label', ctx.get('doc_no_label', 'Invoice No.'))).strip(),
            'authorized_signatory': str(other_dict.get('authorized_signatory', ctx.get('authorized_signatory', 'Authority Signature'))).strip(),
            'b_text': str(other_dict.get('b_text', ctx.get('b_text', 'Powered by Vyavastha'))).strip(),
            'theme_color': str(other_dict.get('theme_color', ctx.get('theme_color', '#000000'))).strip(),
        },
        'items': ctx.get('items', [])
    }
