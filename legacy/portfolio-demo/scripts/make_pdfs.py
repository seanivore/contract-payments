"""Generate placeholder contract / invoice / balance / combined PDFs for the demo job."""
import json, sys
from pathlib import Path
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from reportlab.lib.utils import simpleSplit
from pypdf import PdfWriter

root = Path(sys.argv[1])
job = json.loads((root / "assets/jobs/uid-dmo-101.json").read_text())
c, p1, p2, cp = job["customer"], job["price1"], job["price2"], job["coupon"]
out = root / "assets/pdf"; out.mkdir(parents=True, exist_ok=True)
logo = str(root / "assets/media/banking-profile-icon-photo-bauhaus.png")
W, H = letter; M = 54
usd = lambda cents: f"${cents/100:,.2f}"
ME = ["Sean August Horvath", "Digital Business Consultant", "Massachusetts, US", "sean@august.style"]
CL = [c["business"], c["address"]["line1"], f'{c["address"]["city"]}, {c["address"]["state"]} {c["address"]["postal_code"]}', c["email"]]

def bill(path, n):
    price = p1 if n == 1 else p2
    disc = cp["amount_off"] if n == 1 else 0
    due = price["unit_amount"] - disc
    paid = 0 if n == 1 else p1["unit_amount"] - cp["amount_off"]
    total = p1["unit_amount"] + p2["unit_amount"]
    k = canvas.Canvas(str(path), pagesize=letter)
    k.setTitle(f'{"Invoice" if n == 1 else "Balance"} — {job["project"]}')
    k.setFillColorRGB(0, 0, 0); k.rect(M, H - 40, W - 2*M, 4, fill=1, stroke=0)
    k.setFont("Helvetica-Bold", 30); k.drawString(M, H - 84, "INVOICE" if n == 1 else "BALANCE")
    k.setFont("Helvetica", 8); k.drawString(M, H - 98, f'# {"inv" if n == 1 else "bal"}-dmo-101-{n}')
    k.drawImage(logo, W - M - 80, H - 130, 80, 80, mask="auto")
    y = H - 130
    for a, b in [("Date", "November 2, 2026"), ("Project", job["project"]), ("Starting", "November 9, 2026"),
                 ("Ending", "December 4, 2026"), ("Payment", f"{n} of 2 payments")]:
        k.setFont("Helvetica-Bold", 8); k.drawString(M, y, a); k.setFont("Helvetica", 8); k.drawString(M + 72, y, b); y -= 14
    y -= 14; k.setFont("Helvetica-Bold", 14); k.drawString(M, y, f"Amount Due   {usd(due)}"); y -= 30
    cols = [(M, "Freelancer", ME), (M + 180, "Billing", CL), (M + 360, "Client", [c["name"], c["title"]])]
    for x, head, lines in cols:
        k.setFont("Helvetica-Bold", 8); k.drawString(x, y, head); k.setFont("Helvetica", 8)
        for i, l in enumerate(lines): k.drawString(x, y - 14 - i*12, l)
    y -= 84
    k.setFont("Helvetica-Bold", 8)
    for x, t in [(M, "Item"), (M + 180, "Term")]: k.drawString(x, y, t)
    k.drawRightString(W - M, y, "Amount"); k.line(M, y - 5, W - M, y - 5); k.setFont("Helvetica", 8)
    for i, pr in enumerate([p1, p2]):
        yy = y - 20 - i*16
        k.drawString(M, yy, pr["nickname"]); k.drawString(M + 180, yy, pr["pay_by"]); k.drawRightString(W - M, yy, usd(pr["unit_amount"]))
        k.line(M, yy - 5, W - M, yy - 5)
    y -= 70
    k.setFont("Helvetica-Bold", 8); k.drawString(M, y, "Terms"); k.setFont("Helvetica", 8)
    terms = ("Please submit your first payment to start work." if n == 1 else
             "Final payment is due before project launch. Late payments are subject to fees stipulated in the service agreement.")
    for i, l in enumerate(simpleSplit(terms, "Helvetica", 8, 200)): k.drawString(M, y - 16 - i*11, l)
    rows = [("Subtotal", usd(total)), ("Discount", usd(cp["amount_off"])), ("Total", usd(total - cp["amount_off"])),
            ("Amount Paid", usd(paid)), ("Amount Due", usd(due))]
    for i, (a, b) in enumerate(rows):
        yy = y - 16 - i*16; k.setFont("Helvetica-Bold", 8); k.drawString(M + 300, yy, a)
        k.setFont("Helvetica", 8); k.drawRightString(W - M, yy, b); k.line(M + 300, yy - 5, W - M, yy - 5)
    y -= 130
    k.setFont("Helvetica-Bold", 8); k.drawString(M, y, "Pay through the client portal"); k.setFont("Helvetica", 8)
    for i, l in enumerate(simpleSplit("Payments are processed by Stripe on the next page of the portal. Card, ACH, and wallets supported.", "Helvetica", 8, 220)):
        k.drawString(M, y - 14 - i*11, l)
    k.setFont("Helvetica-Bold", 11); k.drawString(M, 80, "Thank you for your business.")
    k.setFont("Helvetica-Oblique", 7); k.setFillColorRGB(.45, .45, .45)
    k.drawString(M, 50, "Portfolio prototype — fictional client and figures. Payments run in Stripe test mode.")
    k.save()

def contract(path):
    k = canvas.Canvas(str(path), pagesize=letter); k.setTitle(f'Agreement — {job["project"]}')
    total = p1["unit_amount"] + p2["unit_amount"]
    body = [
        ("h", "INDEPENDENT CONTRACTOR AGREEMENT"),
        ("p", f'This independent contractor agreement (the "AGREEMENT"), dated November 2, 2026 (the "EFFECTIVE DATE"), is made between '
              f'{c["name"]}, {c["title"]} of {c["business"]}, {CL[1]}, {CL[2]} (the "COMPANY") and Sean August Horvath, Digital Business '
              f'Consultant (the "FREELANCER"), to set the terms for an exchange of compensation for professional digital web services.'),
        ("s", "1.  SERVICES AND COMPENSATION"),
        ("b", "1.1 Deliverables"),
        ("p", f'The Freelancer was hired by the Company to create: {job["product"]["description"]}.'),
        ("b", "1.2 Term"),
        ("p", "The Freelancer begins work upon receipt of the Company's first payment, slated to start November 9, 2026. All work, "
              "including training and usage tutorials, is to be delivered by December 4, 2026."),
        ("b", "1.3 Payment"),
        ("p", f'The Company will compensate the Freelancer the flat rate of {usd(total)}. The Freelancer has granted the Company a '
              f'discount of {usd(cp["amount_off"])}, leaving a balance of {usd(total - cp["amount_off"])} on the following schedule:'),
        ("i", f'(i) Payment 1: {usd(p1["unit_amount"] - cp["amount_off"])} — {p1["nickname"]}, owed at {p1["pay_by"]}.'),
        ("i", f'(ii) Payment 2: {usd(p2["unit_amount"])} — {p2["nickname"]}, owed {p2["pay_by"]}.'),
        ("s", "2.  OWNERSHIP AND LICENSE"),
        ("p", "Upon receipt of final payment, all rights to the deliverables transfer to the Company. The Freelancer retains the "
              "right to display the work in a professional portfolio."),
        ("s", "3.  CONFIDENTIALITY"),
        ("p", "Each party will hold the other's non-public business information in confidence and use it only to perform this Agreement."),
        ("s", "4.  MAINTENANCE"),
        ("p", "The Freelancer will provide three months of maintenance following launch, covering bug fixes and minor content updates."),
        ("s", "5.  TERMINATION"),
        ("p", "Either party may terminate this Agreement with fourteen days' written notice. Work completed through the termination "
              "date will be invoiced at the pro-rated contract rate."),
        ("s", "6.  GOVERNING LAW"),
        ("p", "This Agreement is governed by the laws of the Commonwealth of Massachusetts."),
        ("s", "7.  SIGNATURES"),
        ("p", "The parties have executed this Agreement as of the Effective Date."),
        ("sig", None),
    ]
    y, page = H - 72, 1
    def foot():
        k.setFont("Times-Italic", 8); k.drawString(M, 36, "Independent Contractor Freelance Agreement — portfolio prototype, fictional client")
        k.drawRightString(W - M, 36, str(page))
    for kind, text in body:
        if kind == "sig":
            if y < 200: foot(); k.showPage(); page += 1; y = H - 72
            y -= 10
            # Typed e-signature: the prototype never ships a real handwritten signature image.
            k.setFont("Times-Italic", 16); k.drawString(M, y - 48, "/s/ Sean August Horvath")
            k.setFont("Times-Roman", 8); k.drawString(M, y - 84, "Signed electronically · November 2, 2026")
            for x, name in [(M, "Sean August Horvath, Freelancer"), (W/2 + 10, f'{c["name"]}, {c["title"]}, Company')]:
                k.line(x, y - 56, x + 220, y - 56); k.setFont("Times-Roman", 10); k.drawString(x, y - 70, name)
            continue
        font, size, indent, gap = {"h": ("Times-Bold", 12, 0, 18), "s": ("Times-Bold", 11, 0, 4), "b": ("Times-Bold", 10.5, 36, 4),
                                   "p": ("Times-Roman", 10.5, 36, 14), "i": ("Times-Bold", 10.5, 64, 4)}[kind]
        if kind == "p" and text.startswith("This independent"): indent = 0
        lines = simpleSplit(text, font, size, W - 2*M - indent)
        if y - len(lines)*14 < 72: foot(); k.showPage(); page += 1; y = H - 72
        k.setFont(font, size)
        for l in lines:
            (k.drawCentredString(W/2, y, l) if kind == "h" else k.drawString(M + indent, y, l)); y -= 14
        y -= gap
    foot(); k.save()

contract(out / "kon-dmo-101.pdf"); bill(out / "inv-dmo-101.pdf", 1); bill(out / "bal-dmo-101.pdf", 2)
w = PdfWriter()
for f in ["kon", "inv", "bal"]: w.append(str(out / f"{f}-dmo-101.pdf"))
w.write(str(out / "uid-dmo-101.pdf")); print(sorted(p.name for p in out.iterdir()))
