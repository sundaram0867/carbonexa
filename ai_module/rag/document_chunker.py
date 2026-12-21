
import re


def split_into_chunks(text, chunk_size=500, overlap=100):
    """Split text into smaller overlapping chunks."""

    words = text.split()
    chunks = []

    start = 0

    while start < len(words):
        end = start + chunk_size
        chunk = " ".join(words[start:end])

        if chunk.strip():
            chunks.append(chunk)

        if end >= len(words):
            break

        start = end - overlap

    return chunks


def chunk_document(document, source_name):
    """Split a document while preserving page references."""

    results = []

    pages = re.split(
        r"--- Page (\d+) ---",
        document
    )

    if len(pages) == 1:
        page_contents = [(None, document)]
    else:
        page_contents = [
            (int(pages[i]), pages[i + 1])
            for i in range(1, len(pages), 2)
        ]

    for page_number, page_text in page_contents:

        chunks = split_into_chunks(page_text)

        for chunk in chunks:
            results.append({
                "chunk_id": len(results) + 1,
                "source": source_name,
                "page": page_number,
                "text": chunk
            })

    return results
