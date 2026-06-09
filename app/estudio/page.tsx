"use client";
import React, { useState, useEffect } from 'react';
import {
    Calendar, Users, BookOpen, Terminal, Sun, Moon,
    UploadCloud, FileText, Sparkles, HelpCircle, Activity, Lightbulb, CheckCircle2, Bookmark, Target, X, LayoutGrid
} from 'lucide-react';
import Link from 'next/link';

interface Flashcard {
    pregunta: string;
    respuesta: string;
    revelada: boolean;
}

interface ResumenEstructurado {
    objetivoPrincipal: string;
    puntosClave: string[];
    conclusiones: string;
}

export default function HerramientasAcademicasPage() {
    const [visualMode, setVisualMode] = useState<'dark' | 'light'>('dark');
    const [dragActive, setDragActive] = useState(false);
    const [archivo, setArchivo] = useState<File | null>(null);
    const [procesando, setProcesando] = useState(false);

    // 📱 INTERFAZ MULTI-DESLIZANTE: Control de navegación móvil
    const [isNavExpanded, setIsNavExpanded] = useState(false);

    // Resultados Reales del Motor de IA
    const [resumen, setResumen] = useState<ResumenEstructurado | null>(null);
    const [flashcards, setFlashcards] = useState<Flashcard[]>([]);

    useEffect(() => {
        const savedTheme = localStorage.getItem('theme-epe-ai');
        if (savedTheme && (savedTheme === 'dark' || savedTheme === 'light')) {
            setVisualMode(savedTheme as 'dark' | 'light');
        }
    }, []);

    const toggleVisualMode = () => {
        setVisualMode((prev: string) => {
            const newTheme = prev === 'dark' ? 'light' : 'dark';
            localStorage.setItem('theme-epe-ai', newTheme);
            return newTheme as 'dark' | 'light';
        });
    };

    const handleProcesarDocumento = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!archivo) return;

        setProcesando(true);

        const reader = new FileReader();
        reader.onload = async (event) => {
            const textoExtraido = event.target?.result as string;

            try {
                const response = await fetch('/api/procesar', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contenidoTexto: textoExtraido,
                        nombreArchivo: archivo.name
                    })
                });

                const dataIA = await response.json();

                if (dataIA.error) {
                    alert("Hubo un problema con la IA: " + dataIA.error);
                } else {
                    setResumen(dataIA.resumen);
                    setFlashcards(dataIA.flashcards.map((fc: any) => ({ ...fc, revelada: false })));
                }
            } catch (error) {
                console.error(error);
                alert("Error de conexión con el clúster cognitivo.");
            } finally {
                setProcesando(false);
            }
        };

        reader.readAsText(archivo);
    };

    const toggleFlashcard = (index: number) => {
        setFlashcards(prev => prev.map((fc, i) => i === index ? { ...fc, revelada: !fc.revelada } : fc));
    };

    const handleDrag = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dragenter" || e.type === "dragover") setDragActive(true);
        else if (e.type === "dragleave") setDragActive(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            setArchivo(e.dataTransfer.files[0]);
        }
    };

    const theme = {
        bgGlobal: visualMode === 'dark' ? 'bg-[#09090b]' : 'bg-[#fafafa]',
        textMain: visualMode === 'dark' ? 'text-zinc-100' : 'text-slate-900',
        sidebarBg: visualMode === 'dark' ? 'bg-[#0c0c0e] border-zinc-800' : 'bg-white border-slate-200 shadow-sm',
        headerBg: visualMode === 'dark' ? 'bg-[#09090b]/80 backdrop-blur-md border-zinc-800/80' : 'bg-white/80 backdrop-blur-md border-slate-200/60',
        cardBg: visualMode === 'dark' ? 'bg-[#121214] border-[#1f1f23]' : 'bg-white border-slate-200 shadow-sm',
        dropZoneBg: dragActive ? 'border-indigo-500 bg-indigo-950/10' : 'border-zinc-800 bg-[#121214]/50'
    };

    return (
        <div className={`flex h-screen ${theme.bgGlobal} transition-colors duration-300 overflow-hidden font-sans antialiased relative`}>
            {/* Patrón de puntos táctico de fondo */}
            <div className="absolute inset-0 pointer-events-none opacity-[0.03] bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:24px_24px] z-0" />

            {/* 💻 SIDEBAR FIJO - SÓLO DESKTOP */}
            <aside className={`w-64 ${theme.sidebarBg} border-r hidden lg:flex flex-col justify-between shrink-0 z-20 transition-all duration-300`}>
                <div>
                    <div className="h-16 flex items-center space-x-3 px-6 border-b border-zinc-800/60">
                        <div className="w-7 h-7 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center shadow-sm">
                            <Terminal className="w-4 h-4 text-zinc-100 stroke-[2.2]" />
                        </div>
                        <span className={`text-xs font-bold tracking-widest uppercase font-mono ${theme.textMain}`}>EPE.AI CLOUD</span>
                    </div>

                    <nav className="p-4 space-y-1.5 mt-4">
                        <Link href="/" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-zinc-400 hover:text-zinc-200 transition-all">
                            <Calendar className="w-4 h-4" /> <span>Mi Agenda</span>
                        </Link>
                        <Link href="/equipo" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-zinc-400 hover:text-zinc-200 transition-all">
                            <Users className="w-4 h-4" /> <span>Workspace Grupal</span>
                        </Link>
                        <Link href="/estudio" className={`flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm transition-all border ${visualMode === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white shadow-sm' : 'bg-slate-100 border-slate-200 text-slate-900'}`}>
                            <BookOpen className="w-4 h-4 text-indigo-400" /> <span>Herramientas Académicas</span>
                        </Link>
                        <Link href="/analisis" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-zinc-400 hover:text-zinc-200 transition-all">
                            <Activity className="w-4 h-4" /> <span>Análisis</span>
                        </Link>
                    </nav>
                </div>
            </aside>

            {/* ÁREA DE CONTENIDO */}
            <div className="flex-1 flex flex-col min-w-0 relative overflow-y-auto z-10">
                <header className={`h-16 border-b ${theme.headerBg} flex items-center justify-between px-4 md:px-6 shrink-0 z-30 sticky top-0`}>
                    <div className="flex items-center space-x-3">

                        {/* 📱 INTERFAZ MÓVIL DESLIZANTE SÚPER MODULAR */}
                        <div className="lg:hidden relative flex items-center">
                            <button
                                onClick={() => setIsNavExpanded(!isNavExpanded)}
                                className="p-2.5 rounded-xl border border-zinc-800 text-indigo-400 bg-[#121214] hover:bg-zinc-800 transition-all flex items-center justify-center"
                            >
                                {isNavExpanded ? <X className="w-4 h-4 text-red-400" /> : <LayoutGrid className="w-4 h-4" />}
                            </button>

                            {/* 🚀 SUB-BARRA DESLIZANTE DE ACCESOS RÁPIDOS */}
                            <div className={`absolute left-12 top-0 flex items-center gap-2 bg-[#0c0c0e] border border-zinc-800 p-1 rounded-xl transition-all duration-300 overflow-hidden shadow-2xl ${isNavExpanded ? 'opacity-100 translate-x-0 max-w-xs' : 'opacity-0 -translate-x-4 max-w-0 pointer-events-none'
                                }`}>
                                <Link href="/" className="p-2 text-zinc-500 hover:text-white"><Calendar className="w-3.5 h-3.5" /></Link>
                                <Link href="/equipo" className="p-2 text-zinc-500 hover:text-white"><Users className="w-3.5 h-3.5" /></Link>
                                <Link href="/estudio" className="p-2 bg-zinc-800 text-white rounded-lg"><BookOpen className="w-3.5 h-3.5" /></Link>
                                <Link href="/analisis" className="p-2 text-zinc-500 hover:text-white"><Activity className="w-3.5 h-3.5" /></Link>
                            </div>
                        </div>

                        <button type="button" onClick={toggleVisualMode} className="p-2 rounded-xl border border-zinc-800 dark:border-zinc-700 text-indigo-400 bg-[#121214]">
                            {visualMode === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
                        </button>
                        <h1 className={`text-xs font-bold font-mono tracking-wider uppercase ${theme.textMain}`}>Herramientas Académicas</h1>
                    </div>
                </header>

                <div className="p-4 md:p-6 max-w-4xl w-full mx-auto space-y-6 pb-24">
                    {/* ZONA DRAG & DROP */}
                    <div className={`p-4 md:p-6 rounded-3xl border ${theme.cardBg} space-y-4`}>
                        <div className="flex items-center space-x-2 text-indigo-400">
                            <Sparkles className="w-4 h-4" />
                            <h2 className="text-xs font-bold uppercase tracking-wider font-mono">Carga de Lecturas y Folletos</h2>
                        </div>

                        <div
                            onDragEnter={handleDrag}
                            onDragOver={handleDrag}
                            onDragLeave={handleDrag}
                            onDrop={handleDrop}
                            className={`border-2 border-dashed rounded-2xl p-6 md:p-8 text-center transition-all ${theme.dropZoneBg} flex flex-col items-center justify-center space-y-3 cursor-pointer`}
                            onClick={() => document.getElementById('fileInput')?.click()}
                        >
                            <input
                                id="fileInput" type="file" className="hidden" accept=".pdf,.txt,.docx"
                                onChange={(e) => e.target.files && setArchivo(e.target.files[0])}
                            />
                            <UploadCloud className="w-10 h-10 text-zinc-600 animate-pulse" />
                            <div className="font-mono text-xs px-2">
                                {archivo ? (
                                    <span className="text-emerald-400 font-bold break-all block">📄 Lectura cargada: {archivo.name}</span>
                                ) : (
                                    <span className="text-zinc-400">Suelta tu folleto aquí o <b className="text-indigo-400">haz clic para explorar</b></span>
                                )}
                            </div>
                            <p className="text-[10px] text-zinc-500 font-mono">PDF, DOCX o TXT para el análisis del clúster académico</p>
                        </div>

                        {archivo && (
                            <div className="flex justify-end pt-1">
                                <button
                                    type="button" onClick={handleProcesarDocumento} disabled={procesando}
                                    className="w-full sm:w-auto px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs font-mono rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
                                >
                                    {procesando ? "IA Leyendo documento..." : "✨ Generar Resumen y Flashcards"}
                                </button>
                            </div>
                        )}
                    </div>

                    {/* CUADRO DE RESUMEN EJECUTIVO REAL */}
                    {resumen && (
                        <div className={`p-4 md:p-6 rounded-3xl border ${theme.cardBg} space-y-5 animate-in fade-in duration-200 font-mono text-xs`}>
                            <h3 className="text-xs font-black uppercase tracking-wider text-zinc-400 flex items-center gap-2 border-b border-zinc-800 pb-2.5">
                                <FileText className="w-4 h-4 text-emerald-500" /> Resumen Ejecutivo Estructurado de IA
                            </h3>

                            <div className="space-y-4">
                                <div className="space-y-1">
                                    <span className="text-[10px] font-bold text-indigo-400 uppercase flex items-center gap-1.5">
                                        <Target className="w-3.5 h-3.5" /> Meta y Alcance del Documento
                                    </span>
                                    <p className="p-3 bg-[#09090b] border border-zinc-800/80 rounded-xl text-zinc-300 leading-relaxed">
                                        {resumen.objetivoPrincipal}
                                    </p>
                                </div>

                                <div className="space-y-1.5">
                                    <span className="text-[10px] font-bold text-emerald-400 uppercase flex items-center gap-1.5">
                                        <Bookmark className="w-3.5 h-3.5" /> Puntos Clave Extraídos
                                    </span>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {resumen.puntosClave.map((punto, idx) => (
                                            <div key={idx} className="p-3 bg-[#09090b] border border-zinc-800/60 rounded-xl text-zinc-400 flex items-start gap-2">
                                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                                                <span className="leading-snug">{punto}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <span className="text-[10px] font-bold text-amber-400 uppercase flex items-center gap-1.5">
                                        <Lightbulb className="w-3.5 h-3.5" /> Conclusión Operativa
                                    </span>
                                    <p className="p-3 bg-[#09090b] border border-zinc-800/80 rounded-xl text-zinc-400 italic leading-relaxed">
                                        {resumen.conclusiones}
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* FLASHCARDS INTERACTIVAS REALES */}
                    {flashcards.length > 0 && (
                        <div className="space-y-4 animate-in fade-in duration-200">
                            <h3 className="text-xs font-bold uppercase font-mono tracking-wider text-zinc-400 flex items-center gap-2">
                                <HelpCircle className="w-4 h-4 text-sky-500" /> Banco de 6 Tarjetas de Estudio Generadas
                            </h3>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {flashcards.map((fc, index) => (
                                    <div
                                        key={index} onClick={() => toggleFlashcard(index)}
                                        className={`p-5 rounded-2xl border font-mono text-xs cursor-pointer min-h-[140px] flex flex-col justify-between transition-all select-none ${fc.revelada
                                            ? 'bg-indigo-950/20 border-indigo-500 text-indigo-200 shadow-[0_0_15px_-5px_rgba(99,102,241,0.3)]'
                                            : 'bg-[#121214] border-zinc-800 text-zinc-300 hover:border-zinc-700 shadow-sm'
                                            }`}
                                    >
                                        <div>
                                            <span className="text-[9px] uppercase font-black tracking-wildest text-zinc-500 block mb-2">
                                                {fc.revelada ? "💡 EXPLICACIÓN DE IA" : `❓ CONCEPTO 0${index + 1}`}
                                            </span>
                                            <p className="font-bold text-xs tracking-tight leading-snug">
                                                {fc.revelada ? fc.respuesta : fc.pregunta}
                                            </p>
                                        </div>
                                        <span className="text-[9px] text-zinc-500 font-bold block text-right mt-4 uppercase">
                                            {fc.revelada ? "Click para ocultar" : "Click para voltear tarjeta"}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
}