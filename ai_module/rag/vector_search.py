import numpy as np

from ai_module.rag.embeddings import generate_embeddings


def search_similar_chunks(query, chunks, top_k=3):
    """Find the most relevant document chunks for a question."""

    if not chunks:
        return []

    texts = [chunk["text"] for chunk in chunks]

    chunk_embeddings = generate_embeddings(texts)
    query_embedding = generate_embeddings([query])[0]

    similarities = np.dot(
        chunk_embeddings,
        query_embedding
    )

    ranked_indices = np.argsort(similarities)[::-1]

    results = []

    for index in ranked_indices[:top_k]:
        result = chunks[index].copy()
        result["similarity_score"] = float(similarities[index])
        results.append(result)

    return results