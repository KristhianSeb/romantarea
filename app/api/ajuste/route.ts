import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_GENAI_API_KEY || "");

export async function POST(req: Request) {
    try {
        const body = await req.json();
        // Aquí aceptamos tanto "eventos" como "events" para evitar el error
        const eventos = body.eventos || body.events;

        if (!eventos || eventos.length === 0) {
            return NextResponse.json({ consejo: "La agenda parece estar vacía o no pude leerla." });
        }

        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash-lite" });

        const prompt = `Analiza esta agenda y dime si hay choques de horario o saturación: ${JSON.stringify(eventos)}.
    Responde solo con un consejo breve y directo de máximo 2 frases.`;

        const result = await model.generateContent(prompt);
        return NextResponse.json({ consejo: result.response.text() });
    } catch (error) {
        console.error(error);
        return NextResponse.json({ consejo: "Error al conectar con la IA." });
    }
}