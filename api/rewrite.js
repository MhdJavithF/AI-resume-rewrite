import express from "express";
import fetch from "node-fetch";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());

const HF_API_URL = "https://api-inference.huggingface.co/models/facebook/bart-large-cnn";

// Split text into chunks
function splitText(text, chunkSize = 800) {
  const words = text.split(" ");
  const chunks = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    chunks.push(words.slice(i, i + chunkSize).join(" "));
  }
  return chunks;
}

// Hugging Face rewrite helper
async function rewriteText(text) {
  const chunks = splitText(text);
  const rewrittenChunks = [];

  for (const chunk of chunks) {
    const response = await fetch(HF_API_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.HF_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ inputs: chunk })
    });

    const data = await response.json();

    if (Array.isArray(data) && data[0]?.summary_text) {
      rewrittenChunks.push(data[0].summary_text);
    } else if (data.error) {
      throw new Error(data.error);
    } else {
      throw new Error("Unexpected response from Hugging Face");
    }
  }

  return rewrittenChunks.join(" ");
}

// Parse sections from resume
function parseResumeSections(text) {
  const sections = {};
  const regex = /(Summary|Skills|Work Experience|Projects):?([\s\S]*?)(?=Summary|Skills|Work Experience|Projects|$)/gi;
  let match;

  while ((match = regex.exec(text)) !== null) {
    const key = match[1].trim();
    const value = match[2].trim();
    if (value) sections[key] = value;
  }

  return sections;
}

// Post-process formatting
function formatSection(section, text) {
  if (section === "Skills") {
    return text
      .replace(/[,;]/g, "\n•") // bullets
      .replace(/\n+/g, "\n")
      .trim()
      .split("\n")
      .map(skill => `• ${skill.trim()}`)
      .join("\n");
  }

  if (section === "Work Experience") {
    return text
      .split(/[\.\n]/)
      .map(line => line.trim())
      .filter(line => line.length > 3)
      .map(line => `• ${line.charAt(0).toUpperCase()}${line.slice(1)}`)
      .join("\n");
  }

  if (section === "Projects") {
    return text
      .split(/[\.\n]/)
      .map(line => line.trim())
      .filter(line => line.length > 3)
      .map(line => `✔ ${line}`)
      .join("\n");
  }

  return text; // Summary stays plain
}

// API route
app.post("/rewrite", async (req, res) => {
  try {
    const { text } = req.body;
    if (!text) return res.status(400).json({ error: "No text provided" });

    const sections = parseResumeSections(text);
    const rewrittenSections = {};

    for (const [key, value] of Object.entries(sections)) {
      const rewritten = await rewriteText(value);
      rewrittenSections[key] = formatSection(key, rewritten);
    }

    res.json({ rewritten: rewrittenSections });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(5000, () => console.log("✅ Server running on http://localhost:5000"));
