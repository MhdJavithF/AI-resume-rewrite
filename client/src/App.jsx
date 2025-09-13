import React, { useState } from "react";
import { jsPDF } from "jspdf";

function App() {
  const [inputText, setInputText] = useState("");
  const [outputText, setOutputText] = useState({});
  const [loading, setLoading] = useState(false);

  const handleRewrite = async () => {
    if (!inputText.trim()) return;
    setLoading(true);
    setOutputText({});

    try {
      const res = await fetch("http://localhost:5000/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: inputText }),
      });

      const data = await res.json();
      if (data.rewritten) {
        setOutputText(data.rewritten);
      } else {
        setOutputText({ Error: data.error || "Couldn’t rewrite text." });
      }
    } catch (err) {
      setOutputText({ Error: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPDF = () => {
    const doc = new jsPDF();
    let yOffset = 10;

    Object.entries(outputText).forEach(([section, content]) => {
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text(section, 10, yOffset);
      yOffset += 7;

      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");

      // Split text to fit page width
      const lines = doc.splitTextToSize(content, 180);
      lines.forEach((line) => {
        if (yOffset > 280) { // Add new page if bottom reached
          doc.addPage();
          yOffset = 10;
        }
        doc.text(line, 10, yOffset);
        yOffset += 6;
      });

      yOffset += 5; // space between sections
    });

    doc.save("Rewritten_Resume.pdf");
  };

  return (
    <div style={{ padding: "2rem", fontFamily: "Arial, sans-serif" }}>
      <h1>AI Resume Rewriter</h1>
      <textarea
        rows="10"
        cols="80"
        placeholder={`Paste your resume text with sections like:\nSummary:\nSkills:\nWork Experience:\nProjects:`}
        value={inputText}
        onChange={(e) => setInputText(e.target.value)}
        style={{ padding: "0.5rem", fontSize: "1rem", width: "100%" }}
      />
      <br />
      <button onClick={handleRewrite} disabled={loading} style={{ margin: "1rem 0", padding: "0.5rem 1rem" }}>
        {loading ? "Rewriting..." : "Rewrite"}
      </button>

      {Object.keys(outputText).length > 0 && (
        <button onClick={handleDownloadPDF} style={{ marginLeft: "1rem", padding: "0.5rem 1rem" }}>
          Download as PDF
        </button>
      )}

      <h2>Rewritten Resume (ATS-friendly):</h2>
      <div style={{ background: "#f9f9f9", padding: "1rem", borderRadius: "8px" }}>
        {Object.entries(outputText).map(([section, content]) => (
          <div key={section} style={{ marginBottom: "1.5rem" }}>
            <h3 style={{ borderBottom: "2px solid #ddd", paddingBottom: "0.3rem" }}>{section}</h3>
            <pre style={{ whiteSpace: "pre-wrap", fontSize: "0.95rem" }}>{content}</pre>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
