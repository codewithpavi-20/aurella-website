
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const { image } = req.body || {};

    if (!image || typeof image !== "string") {
      return res.status(400).json({
        error: "Please upload a skin photo."
      });
    }

    const match = image.match(
      /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/
    );

    if (!match) {
      return res.status(400).json({
        error: "Please upload a JPG, PNG or WEBP image."
      });
    }

    const mime = match[1] === "jpg"
      ? "jpeg"
      : match[1];

    const base64 = match[2];

    if (base64.length > 5_000_000) {
      return res.status(413).json({
        error: "Image is too large. Please use a smaller photo."
      });
    }

    const response = await fetch(
      "https://api.openai.com/v1/responses",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: "gpt-4.1-mini",
          input: [{
            role: "user",
            content: [
              {
                type: "input_text",
                text: "You are AURELLE's cosmetic beauty assistant. Describe only visible skin appearance, such as apparent dryness, oiliness, or visible texture. Do not diagnose diseases or infer identity, age, or ethnicity. Explain that lighting and image quality can affect observations. Give gentle cosmetic skincare suggestions and ask the user to consult a qualified dermatologist for concerning symptoms. Return a concise, friendly report with headings: Visible observations, General skincare tips, and Important note. Do not recommend any third-party brands or invent AURELLE product names."
              },
              {
                type: "input_image",
                image_url: `data:image/${mime};base64,${base64}`
              }
            ]
          }]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("OpenAI error:", data);
      return res.status(502).json({
        error: "AI analysis failed. Please try again."
      });
    }

    const result = (data.output || [])
      .flatMap(item => item.content || [])
      .filter(item => item.type === "output_text")
      .map(item => item.text)
      .join("\n");

    return res.status(200).json({
      result
    });

  } catch (error) {
    console.error("Skin analysis error:", error);

    return res.status(500).json({
      error: "Something went wrong. Please try again."
    });
  }
}
