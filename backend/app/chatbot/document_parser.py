"""
Document Parser - Unified PDF and Image Text Extraction

Supports:
- PDF files (PyPDF2 + pdfplumber fallback)
- Image files (Tesseract OCR): JPG, PNG, JPEG, TIFF
"""
import os
from pathlib import Path
from typing import Optional, Dict
import PyPDF2

try:
    import pdfplumber
    PDFPLUMBER_AVAILABLE = True
except ImportError:
    PDFPLUMBER_AVAILABLE = False
    print("[Parser] Warning: pdfplumber not available, using PyPDF2 only")

try:
    from PIL import Image
    import pytesseract
    TESSERACT_AVAILABLE = True
except ImportError:
    TESSERACT_AVAILABLE = False
    print("[Parser] Warning: pytesseract/PIL not available, image parsing disabled")


class DocumentParser:
    """
    Universal document parser for medical reports.
    
    Supports:
    - PDF: Lab results, imaging reports, prescriptions
    - Images: Scanned documents, photos of reports
    """
    
    # Supported file extensions
    PDF_EXTENSIONS = {'.pdf'}
    IMAGE_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.tiff', '.tif'}
    
    def __init__(self):
        self.tesseract_config = '--oem 3 --psm 6'  # Best for medical documents
    
    def parse_document(self, file_path: str) -> Dict[str, any]:
        """
        Parse document and extract text.
        
        Args:
            file_path: Path to PDF or image file
        
        Returns:
            Dict with:
                - success: bool
                - text: str (extracted text)
                - file_type: str (pdf/image)
                - method: str (extraction method used)
                - error: str (if failed)
        """
        path = Path(file_path)
        
        if not path.exists():
            return {
                "success": False,
                "error": f"File not found: {file_path}",
                "text": "",
                "file_type": "unknown"
            }
        
        extension = path.suffix.lower()
        
        # PDF parsing
        if extension in self.PDF_EXTENSIONS:
            return self._parse_pdf(file_path)
        
        # Image parsing
        elif extension in self.IMAGE_EXTENSIONS:
            return self._parse_image(file_path)
        
        else:
            return {
                "success": False,
                "error": f"Unsupported file type: {extension}",
                "text": "",
                "file_type": "unsupported"
            }
    
    def _parse_pdf(self, file_path: str) -> Dict[str, any]:
        """
        Parse PDF with fallback strategy:
        1. Try PyPDF2 (fast)
        2. Fallback to pdfplumber (more accurate)
        """
        # Try PyPDF2 first
        try:
            text = self._extract_pypdf2(file_path)
            if text and len(text.strip()) > 50:  # Minimum viable text
                print(f"[Parser] ✓ PDF parsed with PyPDF2: {len(text)} chars")
                return {
                    "success": True,
                    "text": text,
                    "file_type": "pdf",
                    "method": "PyPDF2"
                }
        except Exception as e:
            print(f"[Parser] PyPDF2 failed: {e}")
        
        # Fallback to pdfplumber
        if PDFPLUMBER_AVAILABLE:
            try:
                text = self._extract_pdfplumber(file_path)
                if text and len(text.strip()) > 50:
                    print(f"[Parser] ✓ PDF parsed with pdfplumber: {len(text)} chars")
                    return {
                        "success": True,
                        "text": text,
                        "file_type": "pdf",
                        "method": "pdfplumber"
                    }
            except Exception as e:
                print(f"[Parser] pdfplumber failed: {e}")
        
        return {
            "success": False,
            "error": "Could not extract text from PDF",
            "text": "",
            "file_type": "pdf"
        }
    
    def _extract_pypdf2(self, file_path: str) -> str:
        """Extract text using PyPDF2"""
        text = ""
        with open(file_path, 'rb') as file:
            pdf_reader = PyPDF2.PdfReader(file)
            for page_num in range(len(pdf_reader.pages)):
                page = pdf_reader.pages[page_num]
                text += page.extract_text() + "\n\n"
        
        return text.strip()
    
    def _extract_pdfplumber(self, file_path: str) -> str:
        """Extract text using pdfplumber (fallback)"""
        text = ""
        with pdfplumber.open(file_path) as pdf:
            for page in pdf.pages:
                page_text = page.extract_text()
                if page_text:
                    text += page_text + "\n\n"
        
        return text.strip()
    
    def _parse_image(self, file_path: str) -> Dict[str, any]:
        """
        Parse image using Tesseract OCR.
        
        Best for:
        - Scanned medical reports
        - Photos of lab results
        - Handwritten notes (limited accuracy)
        """
        if not TESSERACT_AVAILABLE:
            return {
                "success": False,
                "error": "Tesseract OCR not available. Install: pip install pytesseract pillow",
                "text": "",
                "file_type": "image"
            }
        
        try:
            # Open image
            image = Image.open(file_path)
            
            # Preprocess for better OCR
            image = self._preprocess_image(image)
            
            # Extract text
            text = pytesseract.image_to_string(image, config=self.tesseract_config)
            
            if text and len(text.strip()) > 10:
                print(f"[Parser] ✓ Image parsed with Tesseract: {len(text)} chars")
                return {
                    "success": True,
                    "text": text,
                    "file_type": "image",
                    "method": "Tesseract OCR"
                }
            else:
                return {
                    "success": False,
                    "error": "No text detected in image",
                    "text": "",
                    "file_type": "image"
                }
        
        except Exception as e:
            return {
                "success": False,
                "error": f"Image parsing failed: {str(e)}",
                "text": "",
                "file_type": "image"
            }
    
    def _preprocess_image(self, image: Image.Image) -> Image.Image:
        """
        Preprocess image for better OCR accuracy.
        
        Steps:
        1. Convert to grayscale
        2. Resize if too small
        3. Enhance contrast (future improvement)
        """
        # Convert to grayscale
        if image.mode != 'L':
            image = image.convert('L')
        
        # Resize if too small (OCR works better with larger images)
        width, height = image.size
        if width < 1000:
            scale_factor = 1000 / width
            new_size = (int(width * scale_factor), int(height * scale_factor))
            image = image.resize(new_size, Image.Resampling.LANCZOS)
        
        return image
    
    def is_supported_file(self, filename: str) -> bool:
        """Check if file type is supported"""
        extension = Path(filename).suffix.lower()
        return extension in (self.PDF_EXTENSIONS | self.IMAGE_EXTENSIONS)
    
    def get_file_type(self, filename: str) -> str:
        """Get file type (pdf/image/unsupported)"""
        extension = Path(filename).suffix.lower()
        if extension in self.PDF_EXTENSIONS:
            return "pdf"
        elif extension in self.IMAGE_EXTENSIONS:
            return "image"
        else:
            return "unsupported"


# Singleton instance
_parser_instance = None


def get_document_parser() -> DocumentParser:
    """Get singleton instance of document parser"""
    global _parser_instance
    if _parser_instance is None:
        _parser_instance = DocumentParser()
    return _parser_instance
