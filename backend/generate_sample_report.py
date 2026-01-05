"""Generate a sample medical report PDF for RAG testing"""
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib import colors
from datetime import datetime

def create_sample_medical_report(filename="sample_medical_report.pdf"):
    """Create a sample kidney function test report"""
    
    doc = SimpleDocTemplate(
        filename,
        pagesize=letter,
        rightMargin=72,
        leftMargin=72,
        topMargin=72,
        bottomMargin=18,
    )
    
    # Container for flowable objects
    story = []
    
    # Styles
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Heading1'],
        fontSize=24,
        textColor=colors.HexColor('#1a73e8'),
        spaceAfter=30,
        alignment=1  # Center
    )
    
    heading_style = styles['Heading2']
    normal_style = styles['Normal']
    
    # Title
    story.append(Paragraph("KIDNEY FUNCTION TEST REPORT", title_style))
    story.append(Spacer(1, 12))
    
    # Patient Information
    story.append(Paragraph("Patient Information", heading_style))
    patient_data = [
        ['Name:', 'John Doe'],
        ['Patient ID:', 'CKD-2024-001'],
        ['Date of Birth:', '01/15/1975 (49 years)'],
        ['Gender:', 'Male'],
        ['Test Date:', datetime.now().strftime('%B %d, %Y')],
        ['Physician:', 'Dr. Sarah Johnson, MD']
    ]
    
    patient_table = Table(patient_data, colWidths=[2*inch, 4*inch])
    patient_table.setStyle(TableStyle([
        ('TEXTCOLOR', (0, 0), (0, -1), colors.HexColor('#666666')),
        ('TEXTCOLOR', (1, 0), (1, -1), colors.black),
        ('FONTNAME', (0, 0), (-1, -1), 'Helvetica'),
        ('FONTSIZE', (0, 0), (-1, -1), 10),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
    ]))
    story.append(patient_table)
    story.append(Spacer(1, 20))
    
    # Lab Results
    story.append(Paragraph("Laboratory Test Results", heading_style))
    story.append(Spacer(1, 12))
    
    lab_data = [
        ['Test', 'Result', 'Reference Range', 'Status'],
        ['Serum Creatinine', '1.8 mg/dL', '0.7-1.3 mg/dL', 'HIGH ⚠️'],
        ['Blood Urea Nitrogen (BUN)', '28 mg/dL', '7-20 mg/dL', 'HIGH ⚠️'],
        ['eGFR (CKD-EPI)', '52 mL/min/1.73m²', '>60 mL/min/1.73m²', 'LOW ⚠️'],
        ['Serum Potassium', '5.2 mEq/L', '3.5-5.0 mEq/L', 'HIGH ⚠️'],
        ['Serum Sodium', '138 mEq/L', '135-145 mEq/L', 'NORMAL ✓'],
        ['Serum Calcium', '9.2 mg/dL', '8.5-10.5 mg/dL', 'NORMAL ✓'],
        ['Serum Phosphorus', '4.8 mg/dL', '2.5-4.5 mg/dL', 'HIGH ⚠️'],
        ['Hemoglobin', '11.2 g/dL', '13.5-17.5 g/dL', 'LOW ⚠️'],
        ['Albumin', '3.8 g/dL', '3.5-5.5 g/dL', 'NORMAL ✓']
    ]
    
    lab_table = Table(lab_data, colWidths=[2.5*inch, 1.5*inch, 1.8*inch, 1.2*inch])
    lab_table.setStyle(TableStyle([
        # Header row
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1a73e8')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 11),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
        
        # Body
        ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
        ('TEXTCOLOR', (0, 1), (-1, -1), colors.black),
        ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
        ('FONTSIZE', (0, 1), (-1, -1), 9),
        ('ALIGN', (1, 1), (1, -1), 'CENTER'),
        ('ALIGN', (2, 1), (2, -1), 'CENTER'),
        ('ALIGN', (3, 1), (3, -1), 'CENTER'),
        ('GRID', (0, 0), (-1, -1), 1, colors.grey),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f5f5f5')])
    ]))
    story.append(lab_table)
    story.append(Spacer(1, 20))
    
    # Interpretation
    story.append(Paragraph("Clinical Interpretation", heading_style))
    story.append(Spacer(1, 12))
    
    interpretation = """
    <b>CKD Stage:</b> Stage 3 (Moderate) - eGFR 52 mL/min/1.73m²<br/>
    <br/>
    <b>Key Findings:</b><br/>
    • Elevated serum creatinine (1.8 mg/dL) indicating reduced kidney function<br/>
    • Elevated BUN (28 mg/dL) suggesting decreased kidney filtration<br/>
    • eGFR of 52 indicates moderate chronic kidney disease (CKD Stage 3)<br/>
    • Mild hyperkalemia (5.2 mEq/L) requires dietary monitoring<br/>
    • Elevated phosphorus (4.8 mg/dL) - common in CKD<br/>
    • Mild anemia (Hb 11.2 g/dL) - consistent with CKD Stage 3<br/>
    <br/>
    <b>Recommendations:</b><br/>
    1. Low-protein diet (0.6-0.8 g/kg/day) to reduce kidney workload<br/>
    2. Limit potassium intake - avoid bananas, oranges, tomatoes<br/>
    3. Phosphorus binders with meals if needed<br/>
    4. Blood pressure control - target <130/80 mmHg<br/>
    5. Repeat labs in 3 months to monitor progression<br/>
    6. Consider nephrology referral if eGFR continues to decline<br/>
    7. Annual urine albumin/creatinine ratio test<br/>
    <br/>
    <b>Lifestyle Modifications:</b><br/>
    • Maintain adequate hydration (2-2.5 liters/day unless restricted)<br/>
    • Regular exercise (30 minutes, 5 days/week)<br/>
    • Quit smoking (if applicable)<br/>
    • Limit sodium intake (<2300 mg/day)<br/>
    • Avoid NSAIDs (ibuprofen, naproxen) - use acetaminophen instead<br/>
    """
    
    story.append(Paragraph(interpretation, normal_style))
    story.append(Spacer(1, 20))
    
    # Footer
    story.append(Paragraph("<i>This report is computer-generated and requires physician review.</i>", normal_style))
    story.append(Paragraph(f"<i>Report generated on: {datetime.now().strftime('%B %d, %Y at %I:%M %p')}</i>", normal_style))
    
    # Build PDF
    doc.build(story)
    print(f"✅ Sample medical report created: {filename}")
    return filename


if __name__ == "__main__":
    create_sample_medical_report()
