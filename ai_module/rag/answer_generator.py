def generate_evidence_answer(question, retrieved_chunks):
    """Generate an evidence-linked response."""

    if not retrieved_chunks:
        return {
            "question": question,
            "answer": "Insufficient evidence found.",
            "evidence": [],
            "confidence": "Low"
        }

    evidence = []

    for chunk in retrieved_chunks:
        item = {
            "source": chunk["source"],
            "text": chunk["text"],
            "similarity_score": round(
                chunk["similarity_score"], 3
            )
        }

        if chunk.get("page") is not None:
            item["page"] = chunk["page"]

        if chunk.get("row") is not None:
            item["row"] = chunk["row"]

        evidence.append(item)

    best = evidence[0]

    if best["similarity_score"] < 0.45:
        answer = "Insufficient evidence to answer reliably."
        confidence = "Low"
    else:
        answer = f"Relevant information found: {best['text']}"
        confidence = (
            "High" if best["similarity_score"] >= 0.70
            else "Medium"
        )

    return {
        "question": question,
        "answer": answer,
        "evidence": evidence,
        "confidence": confidence
    }