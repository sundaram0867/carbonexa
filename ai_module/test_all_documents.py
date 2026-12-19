from document_processor import process_document

files = [
    "ai_module/sample_mining_data.csv",
    "ai_module/sample_ocr.png",
    "ai_module/sample_scanned.pdf"
]

for file_path in files:
    print("\n" + "=" * 45)
    print("Testing:", file_path)
    print("=" * 45)

    try:
        result = process_document(file_path)
        print(result)
        print("STATUS: SUCCESS")

    except Exception as error:
        print("STATUS: FAILED")
        print(error)