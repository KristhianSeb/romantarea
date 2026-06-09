import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

// Inicializamos el SDK oficial con tu API Key de Google AI Studio
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function POST(req: Request) {
    try {
        const { contenidoTexto, nombreArchivo } = await req.json();

        if (!contenidoTexto) {
            return NextResponse.json({ error: "No hay contenido para procesar" }, { status: 400 });
        }

        // El PROMPT maestro que obliga a la IA a analizar de verdad y estructurar la respuesta
        const prompt = `
      Eres un procesador educativo de alto rendimiento integrado en EPE.AI CLOUD.
      Analiza el siguiente texto extraído del archivo académico "${nombreArchivo}".
      
      Genera un resumen ejecutivo estructurado y exactamente 6 flashcards de estudio basadas estrictamente en la lectura.
      
      Debes responder ÚNICAMENTE con un objeto JSON válido que tenga exactamente la siguiente estructura (no agregues texto afuera, ni markdown, ni \`\`\`json):
      {
        "resumen": {
          "objetivoPrincipal": "Meta y alcance principal del documento en un párrafo sólido.",
          "puntosClave": [
            "Punto clave detallado 1 extraído del texto",
            "Punto clave detallado 2 extraído del texto",
            "Punto clave detallado 3 extraído del texto",
            "Punto clave detallado 4 extraído del texto"
          ],
          "conclusiones": "Conclusión operativa e impacto del texto analizado."
        },
        "flashcards": [
          {"pregunta": "¿Pregunta conceptual 1 basada en el texto?", "respuesta": "Explicación detallada de la IA"},
          {"pregunta": "¿Pregunta conceptual 2 basada en el texto?", "respuesta": "Explicación detallada de la IA"},
          {"pregunta": "¿Pregunta conceptual 3 basada en el texto?", "respuesta": "Explicación detallada de la IA"},
          {"pregunta": "¿Pregunta conceptual 4 basada en el texto?", "respuesta": "Explicación detallada de la IA"},
          {"pregunta": "¿Pregunta conceptual 5 basada en el texto?", "respuesta": "Explicación detallada de la IA"},
          {"pregunta": "¿Pregunta conceptual 6 basada en el texto?", "respuesta": "Explicación detallada de la IA"}
        ]
      }

      Aquí está el texto del documento para analizar:
      ${contenidoTexto}
    `;

        // Llamada real al modelo inteligente de Google
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
        });

        const respuestaTexto = response.text?.trim() || "{}";

        // Parseamos la respuesta de la IA para enviarla limpia al frontend
        const dataEstructurada = JSON.parse(respuestaTexto);
        return NextResponse.json(dataEstructurada);

    } catch (error) {
        console.error("Error en el motor cognitivo:", error);
        return NextResponse.json({ error: "Error interno al procesar el modelo de IA" }, { status: 500 });
    }
}