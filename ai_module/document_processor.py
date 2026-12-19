
from pypdf import PdfReader
import pandas as pd
import pytesseract
from PIL import Image
import pypdfium2 as pdfium

# Tesseract installation path
pytesseract.pytesseract.tesseract_cmd = (
    r"C:\Users\minin\Tessereact\tesseract.exe"
)


def extract_text_from_pdf(file_path):
    """Extract text from digital and scanned PDF files."""

    pdf_document = None

    try:
        reader = PdfReader(file_path)
        pdf_document = pdfium.PdfDocument(file_path)
        extracted_text = ""

        for page_number, page in enumerate(reader.pages, start=1):
            text = page.extract_text() or ""

            # Use OCR if the page has no extractable text
            if not text.strip():
                pdf_page = pdf_document[page_number - 1]
                bitmap = pdf_page.render(scale=2)
                image = bitmap.to_pil()

                text = pytesseract.image_to_string(
                    image,
                    lang="eng"
                )

                pdf_page.close()

            extracted_text += (
                f"\n--- Page {page_number} ---\n{text}"
            )

        return extracted_text

    except Exception as error:
        raise RuntimeError(
            f"PDF processing error: {error}"
        ) from error

    finally:
        if pdf_document is not None:
            pdf_document.close()


def extract_data_from_csv(file_path):
    """Read data from CSV files."""
    try:
        return pd.read_csv(file_path)

    except Exception as error:
        raise RuntimeError(f"CSV processing error: {error}") from error


def extract_data_from_excel(file_path):
    """Read data from Excel files."""
    try:
        return pd.read_excel(file_path)

    except Exception as error:
        raise RuntimeError(f"Excel processing error: {error}") from error


def extract_text_from_image(file_path):
    """Extract text from images using Tesseract OCR."""
    try:
        image = Image.open(file_path)
        extracted_text = pytesseract.image_to_string(
            image,
            lang="eng"
        )
        return extracted_text.strip()

    except Exception as error:
        raise RuntimeError(f"OCR processing error: {error}") from error


def process_document(file_path):
    """Automatically process supported document formats."""

    file_path = str(file_path)
    extension = file_path.lower()

    if extension.endswith(".pdf"):
        return extract_text_from_pdf(file_path)

    elif extension.endswith(".csv"):
        return extract_data_from_csv(file_path)

    elif extension.endswith((".xlsx", ".xls")):
        return extract_data_from_excel(file_path)

    elif extension.endswith((".png", ".jpg", ".jpeg", ".tif", ".tiff")):
        return extract_text_from_image(file_path)

    else:
        raise ValueError("Unsupported file format")
