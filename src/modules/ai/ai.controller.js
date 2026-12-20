import { GoogleGenerativeAI } from "@google/generative-ai";
import { getDB } from "../../config/db.js";
import dotenv from "dotenv";

dotenv.config();

export const getAiRecommendations = async (req, res, next) => {
  try {
    const db = getDB();
    const { query } = req.body;

    if (!query || !query.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please describe what kind of digital asset you are looking for",
      });
    }

    const products = await db
      .collection("products")
      .find(
        { status: "Approved" },
        {
          projection: {
            title: 1,
            category: 1,
            shortDescription: 1,
            price: 1,
            discountPrice: 1,
            tags: 1,
            fileType: 1,
            thumbnail: 1,
            sellerName: 1,
            averageRating: 1,
          },
        }
      )
      .limit(30)
      .toArray();

    if (products.length === 0) {
      return res.json({
        success: true,
        reasoning: "There are currently no approved products in the marketplace.",
        recommendations: [],
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey.trim()) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

        const catalogSummary = products.map((p) => ({
          id: p._id.toString(),
          title: p.title,
          category: p.category,
          description: p.shortDescription,
          tags: p.tags,
          fileType: p.fileType,
          price: p.discountPrice || p.price,
        }));

        const prompt = `You are a helpful AI shopping assistant for PixelMart digital marketplace.
User request: "${query.trim()}"
Available products JSON: ${JSON.stringify(catalogSummary)}

Select up to 3 most relevant product IDs from the available products JSON that match the user request.
Respond ONLY with a valid JSON object in this exact format without markdown formatting:
{"reasoning": "Short helpful explanation why these products fit", "productIds": ["id1", "id2"]}`;

        const result = await model.generateContent(prompt);
        const responseText = result.response.text().trim();
        const cleanedJson = responseText.replace(/```json|```/g, "").trim();
        const parsed = JSON.parse(cleanedJson);

        const recommendedProducts = products.filter((p) =>
          parsed.productIds?.includes(p._id.toString())
        );

        if (recommendedProducts.length > 0) {
          return res.json({
            success: true,
            reasoning: parsed.reasoning || "Here are the best matches for your project:",
            recommendations: recommendedProducts,
          });
        }
      } catch (aiError) {
        console.error("Gemini API fallback triggered:", aiError.message);
      }
    }

    const keywords = query.toLowerCase().split(/\s+/).filter(Boolean);
    const matched = products
      .map((p) => {
        const text = `${p.title} ${p.category} ${p.shortDescription} ${(p.tags || []).join(" ")} ${p.fileType}`.toLowerCase();
        const score = keywords.reduce((sum, kw) => (text.includes(kw) ? sum + 1 : sum), 0);
        return { product: p, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((item) => item.product);

    const finalProducts = matched.length > 0 ? matched : products.slice(0, 3);

    return res.json({
      success: true,
      reasoning:
        matched.length > 0
          ? `Found ${matched.length} digital asset(s) matching your description.`
          : "Here are some top digital assets from PixelMart you might find useful:",
      recommendations: finalProducts,
    });
  } catch (error) {
    next(error);
  }
};