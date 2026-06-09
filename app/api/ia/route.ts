import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_GENAI_API_KEY || "");

export async function POST(req: Request) {
    try {
        const { prompt } = await req.json();
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-pro" });

        const instruction = `Analiza la siguiente entrada: "${prompt}".
        Responde SOLO un objeto JSON estricto (sin explicaciones, sin markdown):
        {
            "title": "nombre de la tarea",
            "type": "fixed" o "flexible",
            "time": "HH:MM",
            "category": "study" o "work" o "important",
            "reasoning": "Un consejo breve sobre esta tarea."
        }`;

        const result = await model.generateContent(instruction);
        const text = result.response.text();

        // Limpiamos la respuesta para asegurar que solo sea JSON
        const cleanText = text.replace(/```json/g, "").replace(/```/g, "").trim();

        console.log("Respuesta bruta de IA:", cleanText); // MIRA ESTO EN TU TERMINAL

        const data = JSON.parse(cleanText);

        const finalData = {
            title: data.title || "Tarea nueva",
            type: ["fixed", "flexible"].includes(data.type) ? data.type : "flexible",
            time: data.time || "09:00",
            category: ["study", "work", "important"].includes(data.category) ? data.category : "study",
            status: "Agendado por IA",
            reasoning: data.reasoning || "Tarea agendada."
        };

        return NextResponse.json(finalData);
    } catch (error: any) {
        console.error("Error detallado:", error);

        // Detectar si es un error de cuota (429)
        if (error.status === 429) {
            return NextResponse.json(
                { error: "Límite de cuota alcanzado. Espera unos segundos o intenta mañana." },
                { status: 429 }
            );
        }

        return NextResponse.json({ error: "Error en la IA" }, { status: 500 });
    }
}