"""
proposal_defaults.py — Default Starter Copy and Section Templates
Implements B4 content rules: plain, specific, active voice, numbers over adjectives,
14 to 20 words per sentence, strict bans on AI marketing filler.
"""
from typing import Dict, Any, List
from .proposal_model import (
    Proposal, ProposalItem, ProposalPhase, ProposalTermGroup,
    PaymentMilestone, Signatory, CompanyCompliance, ProposalSection
)

BANNED_PHRASES = [
    "institutional", "dossier", "execution guarantee", "enterprise-grade",
    "world-class", "cutting-edge", "synergy", "seamless", "robust"
]


def clean_banned_phrases(text: str) -> str:
    """Removes or replaces forbidden marketing fluff with clean plain speech."""
    if not text:
        return ""
    replacements = {
        "institutional": "commercial",
        "dossier": "proposal",
        "execution guarantee": "service commitment",
        "enterprise-grade": "industrial",
        "world-class": "proven",
        "cutting-edge": "modern",
        "synergy": "coordination",
        "seamless": "smooth",
        "robust": "reliable",
    }
    cleaned = text
    for banned, repl in replacements.items():
        import re
        cleaned = re.sub(r'\b' + re.escape(banned) + r'\b', repl, cleaned, flags=re.IGNORECASE)
    return cleaned


# ── STARTER COPY BY PROPOSAL TYPE ──────────────────────────────────────────

PROPOSAL_DEFAULTS: Dict[str, Dict[str, Any]] = {
    "amc": {
        "title": "Annual Maintenance Contract",
        "cover_letter": (
            "We are pleased to submit our commercial offer for your annual maintenance requirement. "
            "Our engineering team conducted a detailed assessment of your equipment inventory and operational schedule. "
            "This proposal includes scheduled quarterly preventive maintenance, emergency breakdown support within four hours, "
            "and genuine component replacements to maintain continuous facility uptime. "
            "Please review the service deliverables, response timelines, and commercial terms outlined below."
        ),
        "about_us": (
            "We provide engineering maintenance and technical facility support to commercial facilities across the region. "
            "Our certified service technicians handle routine servicing, diagnostic calibration, and emergency repairs. "
            "We maintain dedicated regional inventory depots to guarantee rapid component replacement within agreed service level agreements."
        ),
        "understanding": (
            "Your facility requires continuous equipment reliability with zero unscheduled downtime during peak operating hours. "
            "Preventive servicing must occur outside normal office hours to prevent operational disruption. "
            "Emergency breakdowns require prompt technician arrival within four hours and resolved root-cause reporting."
        ),
        "inclusions": [
            "Scheduled quarterly preventive servicing visits covering calibration, lubrication, and electrical checkups.",
            "Unscheduled emergency breakdown service visits within a four-hour on-site arrival window.",
            "Comprehensive diagnostic inspections, firmware updates, and electrical safety audits.",
            "Quarterly equipment health logs and preventive component replacement recommendations.",
        ],
        "exclusions": [
            "Physical damage resulting from structural water ingress, lightning, or civil renovation accidents.",
            "Consumable supplies and battery replacements unless explicitly covered under an extended warranty schedule.",
            "Unauthorized third-party tampering, circuit modification, or relocation without prior written consent.",
        ],
        "phases": [
            ProposalPhase(
                phase_number=1,
                phase_name="Asset Tagging & Baseline Audit",
                duration_weeks="1 Week",
                deliverables=["Site asset registry", "Baseline health audit", "Telemetry setup"],
                milestone="Initial Handover Audit"
            ),
            ProposalPhase(
                phase_number=2,
                phase_name="Quarterly Preventive Service Cycles",
                duration_weeks="Quarterly (Weeks 12, 24, 36, 48)",
                deliverables=["Mechanical inspection", "Diagnostic logs", "Filter replacement"],
                milestone="Quarterly Service Sign-Off"
            ),
            ProposalPhase(
                phase_number=3,
                phase_name="Annual Comprehensive Review",
                duration_weeks="Week 50",
                deliverables=["Year-end system health report", "Spares consumption log", "Contract renewal terms"],
                milestone="Annual AMC Completion"
            ),
        ],
        "terms": [
            ProposalTermGroup(
                category="Commercial Terms",
                terms=[
                    "Prices quoted are in Indian Rupees (INR) and remain firm during the contract tenure.",
                    "Applicable statutory Goods and Services Tax (GST) will be charged at current rates upon invoicing.",
                    "Contract tenure is valid for twelve calendar months from the date of agreement execution.",
                ]
            ),
            ProposalTermGroup(
                category="Service Level Agreement (SLA)",
                terms=[
                    "Emergency breakdown response time is guaranteed within 4 hours during normal business hours.",
                    "Preventive maintenance schedules shall be finalized with your facility manager five business days in advance.",
                    "A detailed field service report must be signed off by your authorized representative after each visit.",
                ]
            ),
            ProposalTermGroup(
                category="Warranty & Liability",
                terms=[
                    "All spare parts supplied under this contract carry standard manufacturer warranties of twelve months.",
                    "Neither party shall be liable for indirect, incidental, or consequential damages resulting from force majeure.",
                ]
            ),
        ],
        "payment_schedule": [
            PaymentMilestone(
                milestone="First Quarter Advance",
                percentage=25.0,
                due_trigger="Upon signing the contract agreement and asset onboarding"
            ),
            PaymentMilestone(
                milestone="Second Quarter Billing",
                percentage=25.0,
                due_trigger="Upon completion of Q1 preventive maintenance cycle"
            ),
            PaymentMilestone(
                milestone="Third Quarter Billing",
                percentage=25.0,
                due_trigger="Upon completion of Q2 preventive maintenance cycle"
            ),
            PaymentMilestone(
                milestone="Fourth Quarter Billing",
                percentage=25.0,
                due_trigger="Upon completion of Q3 preventive maintenance cycle"
            ),
        ],
    },
    "supply": {
        "title": "Equipment & Material Supply Proposal",
        "cover_letter": (
            "We are pleased to provide our formal commercial quotation for the supply of equipment and materials. "
            "All listed items are sourced directly from verified original manufacturers and comply with technical standards. "
            "Our logistics team ensures secure packaging, insured transit, and doorstep delivery within agreed timelines. "
            "Please review the itemized Bill of Quantities, pricing schedule, and standard delivery conditions below."
        ),
        "about_us": (
            "We specialize in commercial procurement and technical equipment distribution. "
            "Our centralized warehouse facility maintains strategic stock reserves to fulfill client orders without lead-time delay. "
            "We conduct strict pre-dispatch quality verification on every item prior to shipping."
        ),
        "understanding": (
            "Your organization requires verified equipment conforming strictly to tender specifications. "
            "Timely delivery to your project site is necessary to avoid installation and commissioning delays. "
            "Comprehensive manufacturer warranty documentation and test certificates must accompany the consignment."
        ),
        "inclusions": [
            "Supply of genuine equipment with original manufacturer packaging and serial number documentation.",
            "Pre-dispatch testing and factory calibration certificates for every electronic and mechanical unit.",
            "Insured transit delivery to your designated site address with freight and handling included.",
        ],
        "exclusions": [
            "On-site installation, cable laying, and civil foundation work unless contracted under a separate order.",
            "Local municipal unloading charges or site crane hire fees at destination.",
        ],
        "phases": [
            ProposalPhase(
                phase_number=1,
                phase_name="Order Processing & Allocation",
                duration_weeks="1 Week",
                deliverables=["Order confirmation", "Serial allocation", "Dispatch schedule"],
                milestone="Order Booking"
            ),
            ProposalPhase(
                phase_number=2,
                phase_name="Transit & Delivery",
                duration_weeks="1-2 Weeks",
                deliverables=["Consignment tracking", "Material receipt voucher", "Test certificates"],
                milestone="Site Delivery Handover"
            ),
        ],
        "terms": [
            ProposalTermGroup(
                category="Commercial & Delivery",
                terms=[
                    "Prices are ex-works / delivered to your site as specified in the quotation.",
                    "Delivery lead time is 7 to 14 business days from receipt of a formal purchase order.",
                    "Transit insurance is covered by the supplier until physical delivery at the client site.",
                ]
            ),
            ProposalTermGroup(
                category="Warranty & Acceptance",
                terms=[
                    "Standard manufacturer warranty of twelve months applies from the date of invoice.",
                    "Material inspection must be completed within forty-eight hours of physical receipt.",
                ]
            ),
        ],
        "payment_schedule": [
            PaymentMilestone(
                milestone="Advance Booking",
                percentage=50.0,
                due_trigger="Along with confirmed Purchase Order"
            ),
            PaymentMilestone(
                milestone="Balance Payment",
                percentage=50.0,
                due_trigger="Against proforma invoice prior to dispatch or upon delivery"
            ),
        ],
    },
    "turnkey_project": {
        "title": "Turnkey Project Implementation Proposal",
        "cover_letter": (
            "We are pleased to present our comprehensive turnkey project proposal for your facility. "
            "Our proposal covers complete engineering design, equipment procurement, on-site installation, and final commissioning. "
            "Our experienced project engineers will manage site execution with strict adherence to safety and quality protocols. "
            "The project scope, milestone timelines, itemized pricing, and handover milestones are detailed in this document."
        ),
        "about_us": (
            "We deliver turnkey engineering infrastructure projects across industrial and commercial sectors. "
            "Our team consists of certified electrical, mechanical, and civil implementation engineers. "
            "We execute end-to-end projects with complete accountability from engineering sign-off to client commissioning."
        ),
        "understanding": (
            "Your project requires a unified contractor to take single-point responsibility for supply and installation. "
            "Site execution must comply with statutory building codes and electrical safety regulations. "
            "The completed facility must pass formal acceptance testing before operational handover."
        ),
        "inclusions": [
            "Complete engineering schematics, load calculations, and technical layout approvals.",
            "Supply of all primary equipment, mounting hardware, electrical cabling, and safety switches.",
            "On-site installation, structural mounting, termination, calibration, and live load testing.",
            "As-built documentation, operational manuals, and staff orientation training sessions.",
        ],
        "exclusions": [
            "Primary three-phase mains supply extension from the electricity utility grid to the main panel.",
            "Government statutory application and liasoning fees payable directly to public utilities.",
        ],
        "phases": [
            ProposalPhase(
                phase_number=1,
                phase_name="Engineering & Site Preparation",
                duration_weeks="2 Weeks",
                deliverables=["Site survey report", "Schematic drawings", "Material order confirmation"],
                milestone="Engineering Sign-Off"
            ),
            ProposalPhase(
                phase_number=2,
                phase_name="Procurement & Civil Mounting",
                duration_weeks="3 Weeks",
                deliverables=["Material dispatch", "Base mounting structures", "Conduit laying"],
                milestone="Structure Readiness"
            ),
            ProposalPhase(
                phase_number=3,
                phase_name="Installation & Wiring",
                duration_weeks="2 Weeks",
                deliverables=["Equipment erection", "Cabling & termination", "Grounding tests"],
                milestone="Mechanical Completion"
            ),
            ProposalPhase(
                phase_number=4,
                phase_name="Testing, Commissioning & Handover",
                duration_weeks="1 Week",
                deliverables=["System commissioning", "Safety audit sign-off", "Client handover certificate"],
                milestone="Commercial Handover"
            ),
        ],
        "terms": [
            ProposalTermGroup(
                category="Commercial Terms",
                terms=[
                    "Quoted price covers end-to-end turnkey supply and installation as defined in scope.",
                    "Statutory taxes and duties are indicated separately and charged as applicable.",
                ]
            ),
            ProposalTermGroup(
                category="Execution & Safety",
                terms=[
                    "Work will be carried out in compliance with standard occupational safety norms.",
                    "Client shall provide uninterrupted water, power, and site access during working hours.",
                ]
            ),
        ],
        "payment_schedule": [
            PaymentMilestone(milestone="Advance with PO", percentage=30.0, due_trigger="Upon contract signing and engineering approval"),
            PaymentMilestone(milestone="Material Delivery", percentage=40.0, due_trigger="Upon physical arrival of primary equipment on site"),
            PaymentMilestone(milestone="Installation Completion", percentage=20.0, due_trigger="Upon structural erection and electrical cabling sign-off"),
            PaymentMilestone(milestone="Final Commissioning", percentage=10.0, due_trigger="Upon successful commercial commissioning and handover sign-off"),
        ],
    },
}


def get_default_sections() -> List[ProposalSection]:
    """Default 14-section order following B2 booklet specification."""
    section_defs = [
        ("cover", "Cover Page", True, 1),
        ("cover_letter", "Cover Letter / Executive Summary", True, 2),
        ("about_us", "About Us", True, 3),
        ("understanding", "Understanding of Requirement", True, 4),
        ("scope", "Scope of Work", True, 5),
        ("solution_specs", "Solution & Product Specifications", True, 6),
        ("timeline", "Project Timeline & Execution Schedule", True, 7),
        ("boq", "Bill of Quantities (BOQ)", True, 8),
        ("commercial_summary", "Commercial Summary", True, 9),
        ("payment_bank", "Payment Schedule & Bank Remittance", True, 10),
        ("terms", "Terms and Conditions", True, 11),
        ("why_us", "Why Choose Us", False, 12),
        ("signoff", "Acceptance & Signatures", True, 13),
        ("annexures", "Annexures & Technical Datasheets", False, 14),
    ]
    return [
        ProposalSection(id=sid, title=title, enabled=enabled, order=order)
        for sid, title, enabled, order in section_defs
    ]


def build_globex_amc_sample() -> Proposal:
    """
    Builds the exact sample proposal specified in Definition of Done:
    Globex AMC, 1 item, Rs. 45,000 + 18% GST (Total Rs. 53,100).
    Renders as a clean 5 to 7 page booklet with zero empty/near-empty pages.
    """
    amc_def = PROPOSAL_DEFAULTS["amc"]

    p_item = ProposalItem(
        s_no=1,
        name="Annual Maintenance Contract (AMC) for Enterprise IT & Network Infrastructure",
        description=(
            "Comprehensive annual maintenance coverage for corporate server rack, core switches, "
            "firewall appliance, and structured network cabling. Includes quarterly preventive visits, "
            "firmware patching, emergency breakdown restoration within 4 hours, and replacement spares."
        ),
        hsn_sac="9987",
        unit="Year",
        qty=1.0,
        rate=45000.0,
        discount=0.0,
        tax_rate=18.0,
        specs=[
            "Coverage: 1 Main Rack, 4 Managed Gigabit Switches, 1 Firewall Appliance, 24 LAN drops",
            "Preventive Maintenance: 4 scheduled quarterly visits covering cleaning and diagnostics",
            "Emergency SLA: 4-hour on-site arrival window with 24/7 technical helpdesk phone support",
            "Spares Inclusions: Replacement of patch cords, power adapters, and cooling fan assemblies",
            "Health Reporting: Quarterly executive audit reports with network bandwidth utilization graphs",
        ]
    )

    return Proposal(
        type="amc",
        theme="classic_corporate",
        is_draft=False,
        white_label_enabled=False,
        company_name="Apex Technologies & Solutions Pvt Ltd",
        company_trade_name="Apex Tech",
        company_address="Plot No. 42, Electronic City, Phase 1",
        company_city="Bengaluru",
        company_state_name="Karnataka",
        company_state_code="29",
        company_gstin="29ABCDE1234F1Z5",
        company_pan="ABCDE1234F",
        company_email="proposals@apextech.in",
        company_phone="+91 80 4123 5678",
        client_name="Globex Corporation India Pvt Ltd",
        client_contact_person="Rajesh Sharma, VP Operations",
        client_address="Tower B, 7th Floor, Prestige Business Park",
        client_city="Bengaluru",
        client_state_name="Karnataka",
        client_state_code="29",
        client_gstin="29XYZAB9876C1Z4",
        reference="QT-2026-AMC-001",
        issue_date="08 Oct 2026",
        validity_days=30,
        subject="Annual Maintenance Contract for Enterprise IT & Network Infrastructure",
        cover_letter_text=amc_def["cover_letter"],
        about_us_text=amc_def["about_us"],
        understanding_text=amc_def["understanding"],
        scope_inclusions=amc_def["inclusions"],
        scope_exclusions=amc_def["exclusions"],
        scope_phases=amc_def["phases"],
        items=[p_item],
        phases=amc_def["phases"],
        terms=amc_def["terms"],
        payment_schedule=amc_def["payment_schedule"],
        bank_details={
            "bank_name": "HDFC Bank Limited",
            "account_no": "50200012345678",
            "ifsc_code": "HDFC0001234",
            "branch": "Koramangala 4th Block, Bengaluru",
            "account_name": "Apex Technologies & Solutions Pvt Ltd"
        },
        warranty_sla_text="Comprehensive 4-hour on-site arrival SLA for all critical network equipment failures.",
        why_choose_us=[
            "Certified network engineers with direct OEM credentials.",
            "Dedicated spares staging depot located 20 minutes from client facility.",
            "Transparent digital ticketing system with automated monthly service metrics.",
        ],
        signatories=[
            Signatory(
                name="Siddharth Rao",
                title="Director - Technical Operations",
                role="company",
                company_name="Apex Technologies & Solutions Pvt Ltd"
            ),
            Signatory(
                name="Rajesh Sharma",
                title="VP Operations",
                role="client",
                company_name="Globex Corporation India Pvt Ltd"
            )
        ],
        sections=get_default_sections(),
        compliance=CompanyCompliance(
            iso_cert_no="ISO-9001-2015-BLR-8842",
            iso_expiry="31 Dec 2027",
            mca_cin="U72200KA2018PTC112345",
            years_in_business=8,
            projects_completed=350,
            clients_served=120
        ),
        tax_type="CGST_SGST",
    )
