from PIL import Image, ImageDraw

image = Image.new("RGB", (700, 200), "white")
draw = ImageDraw.Draw(image)

draw.text(
    (30, 60),
    "CARBONEXA Mining Report - Borehole B25",
    fill="black"
)

image.save("ai_module/sample_ocr.png")

print("Sample OCR image created!")