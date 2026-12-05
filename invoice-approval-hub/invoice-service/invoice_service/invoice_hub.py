import json
from datetime import date

PURCHASE_ORDERS = {
    "PO-1001": {"vendor": "Acme Cloud Services", "amount": 480000, "received": True},
    "PO-1002": {"vendor": "Nova Logistics", "amount": 125000, "received": True},
    "PO-1003": {"vendor": "Bright Office Supplies", "amount": 32000, "received": False},
    "PO-1004": {"vendor": "Delta Security Systems", "amount": 910000, "received": True},
}

INVOICES = {
    "INV-001": {"id": "INV-001", "vendor": "Acme Cloud Services", "amount": 480000,
                "po_number": "PO-1001", "status": "PENDING", "match": None,
                "submitted_on": "2026-11-28", "decided_by": None, "note": None},
    "INV-002": {"id": "INV-002", "vendor": "Nova Logistics", "amount": 131000,
                "po_number": "PO-1002", "status": "PENDING", "match": None,
                "submitted_on": "2026-12-01", "decided_by": None, "note": None},
    "INV-003": {"id": "INV-003", "vendor": "Bright Office Supplies", "amount": 32000,
                "po_number": "PO-1003", "status": "PENDING", "match": None,
                "submitted_on": "2026-12-03", "decided_by": None, "note": None},
    "INV-004": {"id": "INV-004", "vendor": "Delta Security Systems", "amount": 910000,
                "po_number": "PO-1004", "status": "PENDING", "match": None,
                "submitted_on": "2026-12-04", "decided_by": None, "note": None},
}

ROLE_RANK = {"manager": 1, "finance_head": 2, "cfo": 3}


class InvoiceHub:
    @staticmethod
    def _required_role(amount: float) -> str:
        if amount <= 100000:
            return "manager"
        if amount <= 500000:
            return "finance_head"
        return "cfo"

    @staticmethod
    def list_invoices(status: str) -> str:
        """status: PENDING, APPROVED, REJECTED or ALL"""
        items = [i for i in INVOICES.values() if status == "ALL" or i["status"] == status]
        return json.dumps(items)

    @staticmethod
    def get_invoice(invoice_id: str) -> str:
        inv = INVOICES.get(invoice_id)
        return json.dumps(inv if inv else {"error": "Invoice not found"})

    @staticmethod
    def submit_invoice(vendor: str, amount: float, po_number: str) -> str:
        new_id = "INV-%03d" % (len(INVOICES) + 1)
        INVOICES[new_id] = {"id": new_id, "vendor": vendor, "amount": amount,
                            "po_number": po_number, "status": "PENDING", "match": None,
                            "submitted_on": str(date.today()), "decided_by": None, "note": None}
        return json.dumps(INVOICES[new_id])

    @staticmethod
    def run_matching(invoice_id: str) -> str:
        inv = INVOICES.get(invoice_id)
        if not inv:
            return json.dumps({"error": "Invoice not found"})
        issues = []
        po = PURCHASE_ORDERS.get(inv["po_number"])
        if not po:
            issues.append("PO not found")
        else:
            if po["vendor"] != inv["vendor"]:
                issues.append("Vendor does not match PO")
            if abs(inv["amount"] - po["amount"]) > 0.02 * po["amount"]:
                issues.append("Amount differs from PO by more than 2%")
            if not po["received"]:
                issues.append("Goods/services not yet received")
        for other in INVOICES.values():
            if (other["id"] != inv["id"] and other["vendor"] == inv["vendor"]
                    and other["po_number"] == inv["po_number"] and other["amount"] == inv["amount"]):
                issues.append("Possible duplicate of " + other["id"])
        inv["match"] = "PASS" if not issues else "FAIL"
        return json.dumps({"invoice_id": inv["id"], "result": inv["match"], "issues": issues})

    @staticmethod
    def approve_invoice(invoice_id: str, approver_role: str) -> str:
        inv = INVOICES.get(invoice_id)
        if not inv:
            return json.dumps({"error": "Invoice not found"})
        if inv["match"] != "PASS":
            return json.dumps({"error": "Run matching first; invoice must PASS"})
        needed = InvoiceHub._required_role(inv["amount"])
        if ROLE_RANK.get(approver_role, 0) < ROLE_RANK[needed]:
            return json.dumps({"error": "Requires " + needed + " approval"})
        inv["status"] = "APPROVED"
        inv["decided_by"] = approver_role
        return json.dumps(inv)

    @staticmethod
    def reject_invoice(invoice_id: str, approver_role: str, reason: str) -> str:
        inv = INVOICES.get(invoice_id)
        if not inv:
            return json.dumps({"error": "Invoice not found"})
        inv["status"] = "REJECTED"
        inv["decided_by"] = approver_role
        inv["note"] = reason
        return json.dumps(inv)

    @staticmethod
    def get_pending_summary() -> str:
        pending = [i for i in INVOICES.values() if i["status"] == "PENDING"]
        return json.dumps({"count": len(pending),
                           "total_amount": sum(i["amount"] for i in pending)})