
from document_processor import process_document
from data_analyzer import analyze_mining_data

file_path = "ai_module/sample_mining_data.csv"

# Read mining dataset
data = process_document(file_path)

# Analyze mining dataset
results = analyze_mining_data(data)

print("\nCARBONEXA - Mining Data Analysis")
print("================================")

for key, value in results.items():
    print(f"\n{key}: {value}")
