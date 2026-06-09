"use client";
import React, { useState, useEffect } from 'react';
import {
    Calendar, Users, BookOpen, Terminal, Activity,
    Clock, Zap, Target, BarChart3, Layers, ShieldCheck, AlertOctagon, TrendingUp, Trash2, Menu, X, LayoutGrid
} from 'lucide-react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';

export default function AnalisisDiaPage() {
    const [tareas, setTareas] = useState<any[]>([]);
    const [stats, setStats] = useState({ total: 0, completadas: 0, criticas: 0, eficiencia: 0, deuda: 0 });

    // 📱 INTERFAZ MULTI-DESLIZANTE: Control modular de navegación móvil
    const [isNavExpanded, setIsNavExpanded] = useState(false);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        const { data } = await supabase.from('eventos').select('*').order('time', { ascending: true });
        if (data) {
            setTareas(data);
            const total = data.length;
            const done = data.filter(t => t.status === 'completado').length;
            const criticas = data.filter(t => t.is_critical && t.status !== 'completado').length;
            const eficiencia = total > 0 ? Math.round((done / total) * 100) : 0;

            setStats({ total, completadas: done, criticas, eficiencia, deuda: total - done });
        }
    };

    const handleDeleteTask = async (id: string) => {
        const confirmar = window.confirm("¿Seguro que deseas eliminar esta misión del registro diario, mano?");
        if (!confirmar) return;

        const { error } = await supabase.from('eventos').delete().eq('id', id);
        if (!error) {
            fetchData();
        } else {
            alert("Error al intentar borrar el registro.");
        }
    };

    return (
        <div className="flex h-screen bg-[#09090b] text-zinc-100 font-sans overflow-hidden relative">
            {/* Patrón de puntos táctico de fondo para consistencia visual global */}
            <div className="absolute inset-0 pointer-events-none opacity-[0.03] bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:24px_24px] z-0" />

            {/* 💻 SIDEBAR PERSISTENTE - SÓLO GRANDE (DESKTOP) */}
            <aside className="w-64 border-r border-zinc-800 bg-[#0c0c0e] hidden lg:flex flex-col shrink-0 relative z-25">
                <div className="h-16 flex items-center space-x-3 px-6 border-b border-zinc-800/60">
                    <div className="w-7 h-7 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center shadow-sm">
                        <Terminal className="w-4 h-4 text-zinc-100" />
                    </div>
                    <span className="text-xs font-bold tracking-widest uppercase font-mono">EPE.AI CLOUD</span>
                </div>
                <nav className="p-4 space-y-1.5 mt-4">
                    <Link href="/" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-zinc-400 hover:text-zinc-200">
                        <Calendar className="w-4 h-4" /> <span>Mi Agenda</span>
                    </Link>
                    <Link href="/equipo" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-zinc-400 hover:text-zinc-200">
                        <Users className="w-4 h-4" /> <span>Workspace Grupal</span>
                    </Link>
                    <Link href="/estudio" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-zinc-400 hover:text-zinc-200">
                        <BookOpen className="w-4 h-4" /> <span>Herramientas Académicas</span>
                    </Link>
                    <Link href="/analisis" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-black text-sm bg-zinc-800 border border-zinc-700 text-white shadow-sm">
                        <Activity className="w-4 h-4 text-indigo-400" /> <span>Análisis</span>
                    </Link>
                </nav>
            </aside>

            {/* Panel de Contenido Principal */}
            <main className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 md:space-y-8 relative z-10">

                {/* HEADER CON DESPLIEGUE FLOTANTE PARA MÓVIL */}
                <header className="flex justify-between items-center border-b lg:border-none border-zinc-800/40 pb-4 lg:pb-0 sticky top-0 bg-[#09090b]/80 backdrop-blur-md z-30">
                    <div className="flex items-center space-x-3">

                        {/* 📱 INTERFAZ MÓVIL SLIDER RESPONSIVA */}
                        <div className="lg:hidden relative flex items-center">
                            <button
                                onClick={() => setIsNavExpanded(!isNavExpanded)}
                                className="p-2.5 rounded-xl border border-zinc-800 text-indigo-400 bg-[#121214] hover:bg-zinc-800 transition-all flex items-center justify-center"
                            >
                                {isNavExpanded ? <X className="w-4 h-4 text-red-400" /> : <LayoutGrid className="w-4 h-4" />}
                            </button>

                            {/* 🚀 SUB-BARRA DE ACCESO RÁPIDO INTERACTIVA */}
                            <div className={`absolute left-12 top-0 flex items-center gap-2 bg-[#0c0c0e] border border-zinc-800 p-1 rounded-xl transition-all duration-300 overflow-hidden shadow-2xl ${isNavExpanded ? 'opacity-100 translate-x-0 max-w-xs' : 'opacity-0 -translate-x-4 max-w-0 pointer-events-none'
                                }`}>
                                <Link href="/" className="p-2 text-zinc-500 hover:text-white"><Calendar className="w-3.5 h-3.5" /></Link>
                                <Link href="/equipo" className="p-2 text-zinc-500 hover:text-white"><Users className="w-3.5 h-3.5" /></Link>
                                <Link href="/estudio" className="p-2 text-zinc-500 hover:text-white"><BookOpen className="w-3.5 h-3.5" /></Link>
                                <Link href="/analisis" className="p-2 bg-zinc-800 text-white rounded-lg"><Activity className="w-3.5 h-3.5" /></Link>
                            </div>
                        </div>

                        <h1 className="text-xs md:text-sm font-black uppercase tracking-widest font-mono flex items-center gap-2">
                            <Layers className="w-4 h-4 text-indigo-500 hidden sm:inline" /> DIAGNÓSTICO EJECUTIVO
                        </h1>
                    </div>

                    <button onClick={fetchData} className="text-[10px] bg-zinc-800 hover:bg-zinc-700 px-3 py-1.5 rounded-lg font-mono border border-zinc-700 transition-colors">
                        RECARGAR_DATOS
                    </button>
                </header>

                {/* DASHBOARD DE MÉTRICAS OPERATIVAS COMPACTADO RESPONSIVO */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
                    <div className="p-4 md:p-6 bg-[#121214] border border-zinc-800 rounded-2xl md:rounded-3xl shadow-lg">
                        <p className="text-[9px] md:text-[10px] text-zinc-500 uppercase font-black tracking-wider">Eficiencia Sprint</p>
                        <div className="mt-1 md:mt-2 flex items-baseline gap-2">
                            <span className="text-2xl md:text-4xl font-black font-mono">{stats.eficiencia}%</span>
                            <TrendingUp className="w-3.5 h-3.5 md:w-4 md:h-4 text-emerald-500" />
                        </div>
                    </div>

                    <div className="p-4 md:p-6 bg-[#121214] border border-zinc-800 rounded-2xl md:rounded-3xl shadow-lg">
                        <p className="text-[9px] md:text-[10px] text-zinc-500 uppercase font-black tracking-wider">Deuda Pendiente</p>
                        <span className="text-2xl md:text-4xl font-black font-mono block mt-1 md:mt-2">{stats.deuda}</span>
                    </div>

                    <div className="p-4 md:p-6 bg-[#121214] border border-zinc-800 rounded-2xl md:rounded-3xl shadow-lg">
                        <p className="text-[9px] md:text-[10px] text-zinc-500 uppercase font-black tracking-wider">Riesgo Crítico</p>
                        <span className={`text-2xl md:text-4xl font-black font-mono block mt-1 md:mt-2 ${stats.criticas > 0 ? 'text-red-500' : 'text-emerald-500'}`}>
                            {stats.criticas}
                        </span>
                    </div>

                    <div className="p-4 md:p-6 bg-[#121214] border border-zinc-800 rounded-2xl md:rounded-3xl shadow-lg col-span-2 lg:col-span-1 flex items-center justify-center">
                        {stats.eficiencia > 70 ? (
                            <ShieldCheck className="w-10 h-10 md:w-12 md:h-12 text-emerald-500 drop-shadow-[0_0_10px_rgba(16,185,129,0.2)]" />
                        ) : (
                            <AlertOctagon className="w-10 h-10 md:w-12 md:h-12 text-amber-500 drop-shadow-[0_0_10px_rgba(245,158,11,0.2)]" />
                        )}
                    </div>
                </div>

                {/* LOG DETALLADO RESPONSIVO ADAPTADO A TOUCH */}
                <div className="bg-[#121214] border border-zinc-800 rounded-2xl md:rounded-3xl overflow-hidden shadow-2xl">
                    <div className="p-4 border-b border-zinc-800 bg-[#0c0c0e] text-[10px] font-black uppercase tracking-widest text-zinc-500 font-mono">
                        Log de Ejecución Detallado
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left font-mono text-xs border-collapse">
                            <thead>
                                <tr className="border-b border-zinc-800 text-zinc-500 bg-[#0c0c0e]/50 text-[10px] md:text-xs">
                                    <th className="px-4 md:px-6 py-3.5 font-bold uppercase tracking-wider">HORA</th>
                                    <th className="px-4 md:px-6 py-3.5 font-bold uppercase tracking-wider">MISIÓN / ENTREGABLE</th>
                                    <th className="px-4 md:px-6 py-3.5 font-bold uppercase tracking-wider">ESTADO</th>
                                    <th className="px-4 md:px-6 py-3.5 font-bold uppercase tracking-wider text-right">ACCIONES</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-800/40 text-[11px] md:text-xs">
                                {tareas.map(t => (
                                    <tr key={t.id} className="hover:bg-zinc-800/20 transition-all group">
                                        <td className="px-4 md:px-6 py-4 text-zinc-400 font-medium whitespace-nowrap">{t.time || '12:00'}</td>
                                        <td className="px-4 md:px-6 py-4 max-w-[160px] md:max-w-none">
                                            <div className="flex flex-col min-w-0">
                                                <span className={`font-bold text-zinc-200 truncate ${t.status === 'completado' ? 'line-through text-zinc-600' : ''}`}>
                                                    {t.title}
                                                </span>
                                                {t.description && (
                                                    <span className="text-[10px] text-zinc-500 truncate max-w-xs mt-0.5">
                                                        {t.description}
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 md:px-6 py-4 whitespace-nowrap">
                                            <span className={`text-[9px] md:text-[10px] font-black tracking-wider uppercase px-2 py-0.5 rounded border ${t.status === 'completado'
                                                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                                                    : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                                                }`}>
                                                {t.status || 'pendiente'}
                                            </span>
                                        </td>
                                        <td className="px-4 md:px-6 py-4 text-right whitespace-nowrap">
                                            {/* 📱 AJUSTE TÁCTIL: Opacity visible por defecto en móvil y hover en escritorio */}
                                            <button
                                                onClick={() => handleDeleteTask(t.id)}
                                                className="p-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 lg:opacity-0 group-hover:opacity-100 transition-all duration-150 hover:bg-red-500/20 shadow-sm inline-flex items-center justify-center"
                                                title="Eliminar registro"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                                {tareas.length === 0 && (
                                    <tr>
                                        <td colSpan={4} className="px-4 md:px-6 py-12 text-center text-zinc-600 italic">
                                            SISTEMA EN REPOSO: No hay entregables ni misiones registradas para hoy.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </main>
        </div>
    );
}