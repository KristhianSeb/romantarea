"use client";
import React, { useState, useEffect } from 'react';
import {
    Calendar, Users, BookOpen, Terminal, Activity,
    Clock, Zap, Target, BarChart3, Layers, ShieldCheck, AlertOctagon, TrendingUp
} from 'lucide-react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';

export default function AnalisisDiaPage() {
    const [tareas, setTareas] = useState<any[]>([]);
    const [stats, setStats] = useState({ total: 0, completadas: 0, criticas: 0, eficiencia: 0, deuda: 0 });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        const { data } = await supabase.from('eventos').select('*');
        if (data) {
            setTareas(data);
            const total = data.length;
            const done = data.filter(t => t.status === 'completado').length;
            const criticas = data.filter(t => t.is_critical && t.status !== 'completado').length;
            const eficiencia = total > 0 ? Math.round((done / total) * 100) : 0;

            setStats({ total, completadas: done, criticas, eficiencia, deuda: total - done });
        }
    };

    return (
        <div className="flex h-screen bg-[#09090b] text-zinc-100 font-sans overflow-hidden">
            {/* Sidebar Fijo - Concordancia Visual Exacta */}
            <aside className="w-64 border-r border-zinc-800 bg-[#0c0c0e] flex flex-col shrink-0">
                <div className="h-16 flex items-center space-x-3 px-6 border-b border-zinc-800/60">
                    <div className="w-7 h-7 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center shadow-sm">
                        <Terminal className="w-4 h-4 text-zinc-100" />
                    </div>
                    <span className="text-xs font-bold tracking-widest uppercase font-mono">EPE.AI CLOUD</span>
                </div>
                <nav className="p-4 space-y-1.5 mt-4">
                    <Link href="/" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-zinc-400 hover:text-zinc-200"><Calendar className="w-4 h-4" /> <span>Mi Agenda</span></Link>
                    <Link href="/equipo" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-zinc-400 hover:text-zinc-200"><Users className="w-4 h-4" /> <span>Workspace Grupal</span></Link>
                    <Link href="/estudio" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-zinc-400 hover:text-zinc-200"><BookOpen className="w-4 h-4" /> <span>Herramientas</span></Link>
                    <Link href="/analisis" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-black text-sm bg-zinc-800 border border-zinc-700 text-white"><Activity className="w-4 h-4 text-indigo-400" /> <span>Análisis</span></Link>
                </nav>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-y-auto p-8 space-y-8">
                <header className="flex justify-between items-center">
                    <h1 className="text-sm font-black uppercase tracking-widest font-mono flex items-center gap-2">
                        <Layers className="w-4 h-4 text-indigo-500" /> DIAGNÓSTICO EJECUTIVO
                    </h1>
                    <button onClick={fetchData} className="text-[10px] bg-zinc-800 hover:bg-zinc-700 px-3 py-1.5 rounded-lg font-mono">RECARGAR_DATOS</button>
                </header>

                {/* MÉTRICAS DE ALTO NIVEL */}
                <div className="grid grid-cols-4 gap-6">
                    <div className="p-6 bg-[#121214] border border-zinc-800 rounded-3xl">
                        <p className="text-[10px] text-zinc-500 uppercase font-black">Eficiencia Sprint</p>
                        <div className="mt-2 flex items-baseline gap-2">
                            <span className="text-4xl font-black">{stats.eficiencia}%</span>
                            <TrendingUp className="text-emerald-500" />
                        </div>
                    </div>
                    <div className="p-6 bg-[#121214] border border-zinc-800 rounded-3xl">
                        <p className="text-[10px] text-zinc-500 uppercase font-black">Deuda Pendiente</p>
                        <span className="text-4xl font-black">{stats.deuda}</span>
                    </div>
                    <div className="p-6 bg-[#121214] border border-zinc-800 rounded-3xl">
                        <p className="text-[10px] text-zinc-500 uppercase font-black">Riesgo Crítico</p>
                        <span className={`text-4xl font-black ${stats.criticas > 0 ? 'text-red-500' : 'text-emerald-500'}`}>{stats.criticas}</span>
                    </div>
                    <div className="p-6 bg-[#121214] border border-zinc-800 rounded-3xl flex items-center justify-center">
                        {stats.eficiencia > 70 ? <ShieldCheck className="w-12 h-12 text-emerald-500" /> : <AlertOctagon className="w-12 h-12 text-amber-500" />}
                    </div>
                </div>

                {/* LOG DETALLADO */}
                <div className="bg-[#121214] border border-zinc-800 rounded-3xl overflow-hidden">
                    <div className="p-4 border-b border-zinc-800 bg-[#0c0c0e] text-[10px] font-black uppercase tracking-widest text-zinc-500 font-mono">
                        Log de Ejecución Detallado
                    </div>
                    <table className="w-full text-left font-mono text-xs">
                        <thead>
                            <tr className="border-b border-zinc-800 text-zinc-600">
                                <th className="px-6 py-3">HORA</th>
                                <th className="px-6 py-3">MISIÓN</th>
                                <th className="px-6 py-3">ESTADO</th>
                            </tr>
                        </thead>
                        <tbody>
                            {tareas.map(t => (
                                <tr key={t.id} className="border-b border-zinc-800/50 hover:bg-zinc-800/20">
                                    <td className="px-6 py-4 text-zinc-400">{t.time || '12:00'}</td>
                                    <td className="px-6 py-4 font-bold">{t.title}</td>
                                    <td className="px-6 py-4 text-zinc-500 uppercase">{t.status}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </main>
        </div>
    );
}