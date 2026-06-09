"use client";
import React, { useState, useEffect } from 'react';
import {
    Users, Calendar, BookOpen, Trash2, Terminal, Activity, Sun, Moon,
    Plus, X, Send, Filter, Clock, MessageSquare, Layers, Lock, Folder, User, FileText, Menu, LayoutGrid
} from 'lucide-react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';

export default function EquipoPage() {
    const [miPerfil, setMiPerfil] = useState<{ nombre: string; inicial: string } | null>(null);
    const [equipoActual, setEquipoActual] = useState<any>(null);

    const [listaGrupos, setListaGrupos] = useState<any[]>([]);
    const [nombreUsuarioGlobal, setNombreUsuarioGlobal] = useState('');

    const [nuevoGrupoNombre, setNuevoGrupoNombre] = useState('');
    const [nuevoGrupoPassword, setNuevoGrupoPassword] = useState('');
    const [grupoSeleccionado, setGrupoSeleccionado] = useState<any>(null);
    const [passwordVerificar, setPasswordVerificar] = useState('');
    const [errorPortal, setErrorPortal] = useState<string | null>(null);

    const [inputText, setInputText] = useState('');
    const [inputDesc, setInputDesc] = useState('');
    const [inputFecha, setInputFecha] = useState(new Date().toISOString().split('T')[0]);
    const [priorityBar, setPriorityBar] = useState<'baja' | 'media' | 'alta'>('baja');

    const [events, setEvents] = useState<any[]>([]);
    const [miembros, setMiembros] = useState<any[]>([]);
    const [visualMode, setVisualMode] = useState<'dark' | 'light'>('dark');
    const [miembroFiltrado, setMiembroFiltrado] = useState<string | null>(null);
    const [columnTargetInline, setColumnTargetInline] = useState<string | null>(null);
    const [inlineText, setInlineText] = useState('');
    const [inlineDesc, setInlineDesc] = useState('');
    const [inlineFecha, setInlineFecha] = useState(new Date().toISOString().split('T')[0]);
    const [priorityInline, setPriorityInline] = useState<'baja' | 'media' | 'alta'>('baja');

    const [selectedTask, setSelectedTask] = useState<any>(null);
    const [nuevoComentario, setNuevoComentario] = useState('');
    const [historialActividad, setHistorialActividad] = useState<string[]>([]);

    // 📱 INTERFAZ MULTI-DESLIZANTE: Control de navegación móvil
    const [isNavExpanded, setIsNavExpanded] = useState(false);

    useEffect(() => {
        const savedTheme = localStorage.getItem('theme-epe-ai');
        if (savedTheme) setVisualMode(savedTheme as 'dark' | 'light');

        const perfilGuardado = localStorage.getItem('epe_perfil');
        const equipoGuardado = localStorage.getItem('epe_equipo');

        if (perfilGuardado) {
            const p = JSON.parse(perfilGuardado);
            setMiPerfil(p);
            setNombreUsuarioGlobal(p.nombre);
        }
        if (equipoGuardado) {
            const eq = JSON.parse(equipoGuardado);
            setEquipoActual(eq);
            fetchDatosEquipo(eq.id);
        }

        fetchEquiposDesdeDB();
    }, []);

    useEffect(() => {
        if (!equipoActual?.id) return;
        const channel = supabase.channel(`realtime:${equipoActual.id}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'eventos', filter: `equipo_id=eq.${equipoActual.id}` }, () => {
                fetchDatosEquipo(equipoActual.id);
            }).subscribe();
        return () => { supabase.removeChannel(channel); };
    }, [equipoActual]);

    useEffect(() => {
        if (selectedTask) {
            const tareaActualizada = events.find(e => e.id === selectedTask.id);
            if (tareaActualizada) setSelectedTask(tareaActualizada);
        }
    }, [events]);

    const fetchEquiposDesdeDB = async () => {
        const { data } = await supabase.from('equipos').select('*').order('created_at', { ascending: false });
        if (data) setListaGrupos(data);
    };

    const fetchDatosEquipo = async (id: string) => {
        const { data: evs } = await supabase.from('eventos').select('*').eq('equipo_id', id);
        if (evs) setEvents(evs);

        const { data: mbs } = await supabase.from('perfiles').select('*').eq('equipo_id', id);
        if (mbs) setMiembros(mbs);
    };

    const registrarLogLocal = (msg: string) => {
        const hora = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        setHistorialActividad(prev => [`[${hora}] ${msg}`, ...prev.slice(0, 4)]);
    };

    const handleCrearYEntrar = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!nuevoGrupoNombre.trim() || !nuevoGrupoPassword.trim() || !nombreUsuarioGlobal.trim()) {
            alert("Mano, completa tu Nombre, el del Curso y la Contraseña.");
            return;
        }

        const { data: nuevoEq } = await supabase.from('equipos').insert([{
            nombre: nuevoGrupoNombre.toUpperCase(),
            acceso_pin: nuevoGrupoPassword
        }]).select().single();

        if (nuevoEq) {
            setNuevoGrupoNombre('');
            setNuevoGrupoPassword('');
            entrarAlFlujo(nuevoEq);
        }
    };

    const handleValidarYEntrar = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!nombreUsuarioGlobal.trim() || !passwordVerificar.trim()) {
            alert("⚠️ Pon tu nombre y el PIN para conectarte, mano.");
            return;
        }

        const grupo = listaGrupos.find(g => g.acceso_pin === passwordVerificar.trim());

        if (grupo) {
            const iniciales = nombreUsuarioGlobal.substring(0, 2).toUpperCase();
            await supabase.from('perfiles').insert([{ equipo_id: grupo.id, nombre: nombreUsuarioGlobal, inicial: iniciales }]);
            entrarAlFlujo(grupo);
        } else {
            alert("❌ PIN Incorrecto. No existe ninguna sala con esa clave.");
        }
    };

    const handleEliminarEquipo = async (id: string, nombre: string, e: React.MouseEvent) => {
        e.stopPropagation();
        const confirmar = window.confirm(`¿Seguro que deseas eliminar el clúster "${nombre}" y todas sus tareas, mano?`);
        if (!confirmar) return;

        const { error } = await supabase.from('equipos').delete().eq('id', id);
        if (!error) {
            fetchEquiposDesdeDB();
            registrarLogLocal(`Eliminaste la sala ${nombre}`);
        } else {
            alert("Error al intentar borrar el clúster.");
        }
    };

    const entrarAlFlujo = (equipo: any) => {
        const perfil = { nombre: nombreUsuarioGlobal, inicial: nombreUsuarioGlobal.substring(0, 2).toUpperCase() };
        localStorage.setItem('epe_perfil', JSON.stringify(perfil));
        localStorage.setItem('epe_equipo', JSON.stringify(equipo));
        setMiPerfil(perfil);
        setEquipoActual(equipo);
        setGrupoSeleccionado(null);
        setPasswordVerificar('');
        setErrorPortal(null);
        fetchDatosEquipo(equipo.id);
        fetchEquiposDesdeDB();
        registrarLogLocal(`Ingresaste a ${equipo.nombre}`);
    };

    const agregarMisionGeneral = async (titulo: string, descripcion: string, fechaLim: string, prioridad: string, columnaTarget: string) => {
        if (!titulo.trim() || !equipoActual?.id) return;

        try {
            const texto = titulo.toLowerCase();
            const esAcademico = texto.includes("estudio") || texto.includes("tarea") || texto.includes("tecsup") || texto.includes("usil");
            const esCritico = (prioridad === 'alta') || texto.includes("urgente") || texto.includes("examen");

            const nuevaTarea = {
                title: titulo.trim(),
                description: descripcion.trim() || "Sin descripción detallada del entregable.",
                time: "12:00",
                fecha_limite: fechaLim || new Date().toISOString().split('T')[0],
                type: esAcademico ? "académico" : "general",
                category: prioridad,
                status: columnaTarget,
                is_critical: esCritico,
                equipo_id: equipoActual.id,
                agenda_name: esAcademico ? "Estudio" : "Trabajo",
                asignado_a_nombre: miPerfil?.nombre || "Miembro",
                comments_log: []
            };

            const { error } = await supabase.from('eventos').insert([nuevaTarea]);
            if (!error) {
                registrarLogLocal(`Misión creada.`);
                await fetchDatosEquipo(equipoActual.id);
            }
        } catch (err) {
            console.error(err);
        }
    };

    const handleEnviarComentario = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!nuevoComentario.trim() || !selectedTask || !miPerfil) return;

        const estructuraComentario = {
            id: Date.now().toString(),
            autor: miPerfil.nombre,
            inicial: miPerfil.inicial,
            texto: nuevoComentario.trim(),
            fecha: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };

        const listaActualizada = [...(Array.isArray(selectedTask.comments_log) ? selectedTask.comments_log : []), estructuraComentario];
        const { error } = await supabase.from('eventos').update({ comments_log: listaActualizada }).eq('id', selectedTask.id);
        if (!error) {
            setNuevoComentario('');
            await fetchDatosEquipo(equipoActual.id);
        }
    };

    const handleAddTaskBar = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!inputText.trim()) return;
        await agregarMisionGeneral(inputText, inputDesc, inputFecha, priorityBar, 'pendiente');
        setInputText('');
        setInputDesc('');
    };

    const handleAddTaskInlineForm = async (e: React.FormEvent, statusCol: string) => {
        e.preventDefault();
        if (!inlineText.trim()) return;
        await agregarMisionGeneral(inlineText, inlineDesc, inlineFecha, priorityInline, statusCol);
        setInlineText('');
        setInlineDesc('');
        setColumnTargetInline(null);
    };

    const deleteEvent = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (selectedTask?.id === id) setSelectedTask(null);
        const { error } = await supabase.from('eventos').delete().eq('id', id);
        if (!error) await fetchDatosEquipo(equipoActual.id);
    };

    const moveTask = async (id: string, newStatus: string) => {
        await supabase.from('eventos').update({ status: newStatus }).eq('id', id);
        if (equipoActual) await fetchDatosEquipo(equipoActual.id);
    };

    const handleDragStart = (e: React.DragEvent, id: string) => { e.dataTransfer.setData("text/plain", id); };
    const handleDrop = async (e: React.DragEvent, newStatus: string) => {
        e.preventDefault();
        const id = e.dataTransfer.getData("text/plain");
        if (id) {
            await moveTask(id, newStatus);
            registrarLogLocal(`Misión reubicada.`);
        }
    };

    const handleCerrarSesionCluster = () => {
        localStorage.removeItem('epe_equipo');
        setEquipoActual(null);
        setEvents([]);
    };

    const toggleVisualMode = () => {
        setVisualMode((prev) => {
            const newTheme = prev === 'dark' ? 'light' : 'dark';
            localStorage.setItem('theme-epe-ai', newTheme);
            return newTheme;
        });
    };

    const getPriorityStyles = (prio: string) => {
        switch (prio) {
            case 'alta': return 'bg-red-500/10 border-red-500/30 text-red-400';
            case 'media': return 'bg-amber-500/10 border-amber-500/30 text-amber-400';
            default: return 'bg-sky-500/10 border-sky-500/30 text-sky-400';
        }
    };

    const escanearHuecosEquipoDinámico = () => {
        const tareasPendientes = events.filter(e => e.status !== 'completado' && e.time);
        if (tareasPendientes.length === 0) return "Día despejado de clúster.";

        const horarios = tareasPendientes.map(t => {
            const [h, m] = t.time.split(':').map(Number);
            return h * 60 + m;
        }).sort((a, b) => a - b);

        let huecoMaximo = 0;
        let inicioHueco = "14:00";
        let finHueco = "18:00";

        for (let i = 0; i < horarios.length - 1; i++) {
            const gap = horarios[i + 1] - horarios[i];
            if (gap > huecoMaximo && gap >= 60) {
                huecoMaximo = gap;
                inicioHueco = `${Math.floor(horarios[i] / 60).toString().padStart(2, '0')}:00`;
                finHueco = `${Math.floor(horarios[i + 1] / 60).toString().padStart(2, '0')}:00`;
            }
        }
        return huecoMaximo > 0 ? `${inicioHueco} - ${finHueco}` : "17:00 - 19:00";
    };

    const columns = [
        { id: 'pendiente', title: 'POR HACER', color: 'text-amber-500', dot: 'bg-amber-400' },
        { id: 'en proceso', title: 'EN CURSO', color: 'text-sky-400', dot: 'bg-sky-400' },
        { id: 'completado', title: 'FINALIZADO', color: 'text-emerald-400', dot: 'bg-emerald-400' }
    ];

    const eventosFiltrados = miembroFiltrado ? events.filter(e => e.asignado_a_nombre === miembroFiltrado) : events;
    const eficienciaGlobal = events.length > 0 ? Math.round((events.filter(e => e.status === 'completado').length / events.length) * 100) : 0;

    return (
        <div className={`flex h-screen overflow-hidden font-sans bg-[#09090b] text-zinc-100 relative`}>
            {/* Patrón de puntos táctico */}
            <div className="absolute inset-0 pointer-events-none opacity-[0.03] bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:24px_24px] z-0" />

            {/* 💻 SIDEBAR FIJO - SÓLO DESKTOP */}
            <aside className="w-64 border-r border-zinc-800 bg-[#0c0c0e] hidden lg:flex flex-col justify-between shrink-0 z-25 relative">
                <div>
                    <div className="h-16 flex items-center space-x-3 px-6 border-b border-zinc-800/60">
                        <div className="w-7 h-7 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center shadow-sm">
                            <Terminal className="w-4 h-4 text-zinc-100 stroke-[2.2]" />
                        </div>
                        <span className="text-xs font-bold tracking-widest uppercase font-mono text-zinc-100">EPE.AI CLOUD</span>
                    </div>
                    <nav className="p-4 space-y-1.5 mt-4">
                        <Link href="/" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-zinc-400 hover:text-zinc-200">
                            <Calendar className="w-4 h-4" /> <span>Mi Agenda</span>
                        </Link>
                        <button type="button" onClick={() => setEquipoActual(null)} className="w-full flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-black text-sm bg-zinc-800 border border-zinc-700 text-white shadow-sm text-left">
                            <Users className="w-4 h-4 text-indigo-400" /> <span>Workspace Grupal</span>
                        </button>
                        <Link href="/estudio" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-zinc-400 hover:text-zinc-200">
                            <BookOpen className="w-4 h-4" /> <span>Herramientas Académicas</span>
                        </Link>
                        <Link href="/analisis" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-zinc-400 hover:text-zinc-200">
                            <Activity className="w-4 h-4" /> <span>Análisis</span>
                        </Link>
                    </nav>
                </div>
                {miPerfil && (
                    <div className="p-4 border-t border-zinc-800/40">
                        <div className="flex items-center gap-3 p-2 bg-zinc-900/40 rounded-xl border border-zinc-800/40">
                            <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center font-black text-[10px] text-white uppercase">{miPerfil.inicial}</div>
                            <span className="text-xs font-bold truncate text-zinc-300">{miPerfil.nombre}</span>
                        </div>
                    </div>
                )}
            </aside>

            {/* CONTENEDOR DE TRABAJO PRINCIPAL */}
            <div className="flex-1 flex flex-col relative overflow-hidden z-10">

                {/* SUB-HEADER COMPARTIDO */}
                <header className="h-16 border-b border-zinc-800 bg-[#09090b] flex items-center justify-between px-4 md:px-6 shrink-0 relative z-20 sticky top-0">
                    <div className="flex items-center gap-3">
                        {/* 📱 BOTÓN INTERACTIVO MODULAR PARA MÓVIL */}
                        <div className="lg:hidden relative flex items-center">
                            <button
                                onClick={() => setIsNavExpanded(!isNavExpanded)}
                                className="p-2.5 rounded-xl border border-zinc-800 text-indigo-400 bg-[#121214] hover:bg-zinc-800 transition-all flex items-center justify-center"
                            >
                                {isNavExpanded ? <X className="w-4 h-4 text-red-400" /> : <LayoutGrid className="w-4 h-4" />}
                            </button>

                            <div className={`absolute left-12 top-0 flex items-center gap-2 bg-[#0c0c0e] border border-zinc-800 p-1 rounded-xl transition-all duration-300 overflow-hidden shadow-2xl ${isNavExpanded ? 'opacity-100 translate-x-0 max-w-xs' : 'opacity-0 -translate-x-4 max-w-0 pointer-events-none'
                                }`}>
                                <Link href="/" className="p-2 text-zinc-500 hover:text-white"><Calendar className="w-3.5 h-3.5" /></Link>
                                <Link href="/equipo" className="p-2 bg-zinc-800 text-white rounded-lg"><Users className="w-3.5 h-3.5" /></Link>
                                <Link href="/estudio" className="p-2 text-zinc-500 hover:text-white"><BookOpen className="w-3.5 h-3.5" /></Link>
                                <Link href="/analisis" className="p-2 text-zinc-500 hover:text-white"><Activity className="w-3.5 h-3.5" /></Link>
                            </div>
                        </div>

                        <button type="button" onClick={toggleVisualMode} className="p-2 rounded-xl border border-zinc-700 text-indigo-400 bg-[#121214] flex items-center justify-center">
                            {visualMode === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
                        </button>
                        <h2 className="text-xs font-bold uppercase tracking-widest font-mono flex items-center gap-2 text-zinc-200 max-w-[180px] sm:max-w-none truncate">
                            {equipoActual ? `CURSO: ${equipoActual.nombre}` : "WORKSPACE GRUPAL"}
                        </h2>
                    </div>
                    {equipoActual && (
                        <div className="flex items-center gap-2 sm:gap-4 font-mono text-[10px] sm:text-[11px]">
                            <span className="text-zinc-500 bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded-md hidden sm:inline">PIN: {equipoActual.acceso_pin}</span>
                            <button onClick={handleCerrarSesionCluster} className="bg-zinc-800 hover:bg-zinc-700 text-zinc-200 px-2.5 py-1 rounded-xl font-bold uppercase transition-all border border-zinc-700">
                                Salir
                            </button>
                        </div>
                    )}
                </header>

                {/* VISTA DINÁMICA DE LA INTERFAZ */}
                {!equipoActual ? (
                    <div className="flex-1 p-4 md:p-8 overflow-y-auto relative z-10">
                        <div className="max-w-5xl mx-auto space-y-6 md:space-y-8 relative z-10">
                            <div className="flex flex-col gap-1.5">
                                <h1 className="text-base md:text-lg font-black uppercase tracking-tight font-mono text-zinc-100">Panel de Clústeres Grupales</h1>
                                <p className="text-xs text-zinc-500 font-mono">Genera salas Kanban independientes protegidas por contraseña para tus proyectos de estudio o conéctate al instante.</p>

                                {/* SECCIÓN ALIAS, PIN Y CONECTAR RESPONSIVA */}
                                <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-[#121214] border border-zinc-800 p-3 rounded-2xl w-full max-w-3xl shadow-xl">
                                    <div className="flex items-center gap-2 bg-[#09090b] border border-zinc-800/80 px-3 py-2 rounded-xl flex-1">
                                        <User className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                                        <input value={nombreUsuarioGlobal} onChange={(e) => setNombreUsuarioGlobal(e.target.value)} placeholder="Introduce tu Alias (Ej: Óscar)..." className="bg-transparent border-none focus:outline-none text-xs text-white font-mono w-full" />
                                    </div>
                                    <div className="flex items-center gap-2 bg-[#09090b] border border-zinc-800/80 px-3 py-2 rounded-xl sm:w-44">
                                        <Lock className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                                        <input type="password" value={passwordVerificar} onChange={(e) => setPasswordVerificar(e.target.value)} placeholder="Ingresar PIN..." className="bg-transparent border-none focus:outline-none text-xs text-white font-mono w-full text-indigo-400 tracking-wider font-bold" />
                                    </div>
                                    <button onClick={() => handleValidarYEntrar()} className="bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 rounded-xl text-xs font-black font-mono transition-all shadow-md uppercase tracking-wider">
                                        Conectar
                                    </button>
                                </div>
                            </div>

                            {/* REJILLA DE CREACIÓN Y CURSOS ACTIVOS */}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                                <div className="p-5 bg-[#121214] border border-dashed border-zinc-800 rounded-2xl flex flex-col justify-between h-48 hover:border-zinc-700 transition-all font-mono">
                                    <div className="space-y-2">
                                        <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest block">Fundar Nuevo Kanban</span>
                                        <input value={nuevoGrupoNombre} onChange={(e) => setNuevoGrupoNombre(e.target.value)} placeholder="Nombre del Curso (Ej: COMUNICACION)..." className="w-full bg-[#09090b] border border-zinc-800 p-2 rounded-xl text-xs text-white focus:outline-none" />
                                        <input type="password" value={nuevoGrupoPassword} onChange={(e) => setNuevoGrupoPassword(e.target.value)} placeholder="Asignar PIN..." className="w-full bg-[#09090b] border border-zinc-800 p-2 rounded-xl text-xs text-white focus:outline-none" />
                                    </div>
                                    <button onClick={handleCrearYEntrar} className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-2 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1">
                                        <Plus className="w-3.5 h-3.5" /> Desplegar Sala
                                    </button>
                                </div>

                                {listaGrupos.map(g => (
                                    <div key={g.id} className="p-5 bg-[#121214] border border-zinc-800 rounded-2xl flex flex-col justify-between h-48 hover:border-indigo-500/30 transition-all shadow-lg group font-mono relative">
                                        <div>
                                            <div className="flex justify-between items-start mb-2">
                                                <div className="w-8 h-8 rounded-lg bg-[#09090b] border border-zinc-800 flex items-center justify-center">
                                                    <Folder className="w-4 h-4 text-zinc-500 group-hover:text-indigo-400 transition-colors" />
                                                </div>
                                                <button
                                                    onClick={(e) => handleEliminarEquipo(g.id, g.nombre, e)}
                                                    className="p-1.5 rounded bg-red-500/10 border border-red-500/20 text-red-400 md:opacity-0 group-hover:opacity-100 transition-all duration-150 hover:bg-red-500/20"
                                                    title="Eliminar este clúster"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                            <h3 className="font-black text-xs uppercase tracking-wider text-zinc-200 truncate">{g.nombre}</h3>
                                            <p className="text-[9px] text-zinc-600 font-mono mt-0.5 truncate">ID: {g.id.substring(0, 8).toUpperCase()}</p>
                                        </div>

                                        <button
                                            onClick={() => {
                                                if (!nombreUsuarioGlobal.trim()) { alert("Digita tu nombre en la barra de arriba."); return; }
                                                setGrupoSeleccionado(g);
                                            }}
                                            className="w-full py-2 bg-zinc-850 text-zinc-300 hover:text-white text-[10px] font-black rounded-xl group-hover:bg-indigo-600 transition-all flex items-center justify-center gap-2 border border-zinc-800/80 group-hover:border-indigo-500"
                                        >
                                            <Lock className="w-3 h-3 text-zinc-500 group-hover:text-white" /> VERIFICAR SEGURIDAD
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                ) : (
                    /* 🔴 RENDIMIENTO KANBAN RESPONSIVO EN FILAS/COLUMNAS FLUIDAS */
                    <div className="flex-1 flex flex-col overflow-hidden relative z-10">
                        <div className="p-3 bg-[#0c0c0e] border-b border-zinc-800/60 flex justify-end px-4 md:px-6 relative z-10">
                            <div className="flex items-center space-x-2 font-mono text-xs">
                                <Filter className="w-3.5 h-3.5 text-zinc-500" />
                                <select value={miembroFiltrado || ''} onChange={(e) => setMiembroFiltrado(e.target.value || null)} className="bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1 focus:outline-none text-white text-[11px]">
                                    <option value="">Todos los integrantes</option>
                                    {miembros.map((m: any) => (
                                        <option key={m.id || m.nombre} value={m.nombre}>{m.nombre}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* TABLERO KANBAN RESPONSIVO (Flex-Col en Móviles, Flex-Row en PCs) */}
                        <div className="flex-1 flex flex-col lg:flex-row gap-5 p-4 md:p-6 overflow-x-visible lg:overflow-x-auto items-stretch lg:items-start pb-44 relative z-10">
                            {columns.map(col => (
                                <div key={col.id} className="flex flex-col max-h-none lg:max-h-full w-full lg:w-[350px] shrink-0 rounded-2xl p-3 border bg-[#121214]/40 border-zinc-800 border-t-4" onDragOver={(e) => e.preventDefault()} onDrop={(e) => handleDrop(e, col.id)}>
                                    <div className="mb-3 flex justify-between items-center px-1 font-mono text-xs">
                                        <span className="font-bold uppercase tracking-wider flex items-center gap-2">
                                            <div className={`w-2 h-2 rounded-full ${col.dot}`} />
                                            <span className={col.color}>{col.title}</span>
                                            <span className="text-[10px] px-1.5 py-0.2 bg-zinc-800 text-zinc-400 rounded-full">
                                                {eventosFiltrados.filter(e => (e.status || 'pendiente') === col.id).length}
                                            </span>
                                        </span>
                                        <button type="button" onClick={() => setColumnTargetInline(columnTargetInline === col.id ? null : col.id)} className="p-1 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-400">
                                            <Plus className="w-3.5 h-3.5" />
                                        </button>
                                    </div>

                                    {columnTargetInline === col.id && (
                                        <form onSubmit={(e) => handleAddTaskInlineForm(e, col.id)} className="p-4 bg-[#121214] border border-zinc-700 rounded-xl space-y-2 mb-3 shadow-xl relative z-20">
                                            <input autoFocus type="text" value={inlineText} onChange={(e) => setInlineText(e.target.value)} placeholder="Título..." className="w-full bg-transparent border-b border-zinc-800 text-xs text-white focus:outline-none pb-1 font-mono" />
                                            <textarea value={inlineDesc} onChange={(e) => setInlineDesc(e.target.value)} placeholder="Especificaciones..." className="w-full bg-transparent border-none text-[11px] text-zinc-400 focus:outline-none h-12 resize-none font-mono" />
                                            <div className="flex justify-between items-center pt-2 font-mono">
                                                <select value={priorityInline} onChange={(e: any) => setPriorityInline(e.target.value)} className="text-[10px] bg-transparent text-zinc-500 focus:outline-none">
                                                    <option value="baja">Baja</option>
                                                    <option value="media">Media</option>
                                                    <option value="alta">Alta</option>
                                                </select>
                                                <button type="submit" className="text-[10px] font-bold bg-indigo-600 text-white px-3 py-1 rounded-md">Fijar</button>
                                            </div>
                                        </form>
                                    )}

                                    <div className="space-y-3 overflow-y-visible lg:overflow-y-auto pr-1 min-h-[100px]">
                                        {eventosFiltrados.filter(e => (e.status || 'pendiente') === col.id).map(ev => (
                                            <div key={ev.id} draggable onDragStart={(e) => handleDragStart(e, ev.id)} onClick={() => setSelectedTask(ev)} className="p-4 rounded-xl border bg-[#121214] border-zinc-800/90 hover:border-zinc-700 cursor-pointer relative group transition-all duration-150">
                                                <button type="button" onClick={(e) => deleteEvent(ev.id, e)} className="absolute top-3 right-3 p-1.5 rounded opacity-100 lg:opacity-0 group-hover:opacity-100 transition-all bg-[#09090b] border border-zinc-800 text-zinc-500 hover:text-red-400">
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                                <div className="flex justify-between font-mono text-[9px] text-zinc-500 mb-1.5">
                                                    <span className={`px-1.5 py-0.2 rounded border ${getPriorityStyles(ev.category)}`}>{ev.category || 'baja'}</span>
                                                    <span>📅 {ev.fecha_limite ? ev.fecha_limite.split('T')[0] : 'Hoy'}</span>
                                                </div>
                                                <h4 className="text-xs font-bold text-zinc-200 font-mono tracking-tight line-clamp-1 pr-6">{ev.title}</h4>
                                                <p className="text-[11px] mt-1 font-mono text-zinc-500 line-clamp-2 leading-relaxed">{ev.description}</p>

                                                <div className="mt-3 pt-2.5 border-t border-zinc-800/40 flex justify-between items-center text-[10px] font-mono text-zinc-500">
                                                    <span className="flex items-center gap-1 text-indigo-400"><MessageSquare className="w-3 h-3" /> {Array.isArray(ev.comments_log) ? ev.comments_log.length : 0} debates</span>
                                                    <span className="bg-[#09090b] border border-zinc-800 text-zinc-400 font-bold px-1.5 py-0.2 rounded uppercase text-[8px]">👤 {ev.asignado_a_nombre ? String(ev.asignado_a_nombre).slice(0, 6) : 'Mbr'}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}

                            {/* BITÁCORA MÈTRICAS ADJUNTA AL CANVAS */}
                            <div className="w-full lg:w-64 shrink-0 p-4 font-mono text-[11px] bg-[#121214]/60 border border-zinc-800 rounded-2xl space-y-4 relative z-10">
                                <h4 className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">Métricas de Rendimiento</h4>
                                <div className="p-3.5 bg-[#09090b] border border-zinc-800/60 rounded-xl space-y-2">
                                    <div className="flex justify-between items-center text-[10px]">
                                        <span>PROGRESO ACTUAL:</span>
                                        <span className="text-emerald-400 font-black">{eficienciaGlobal}%</span>
                                    </div>
                                    <div className="w-full h-1.5 bg-zinc-950 rounded-full overflow-hidden border border-zinc-900">
                                        <div className="bg-gradient-to-r from-indigo-500 to-emerald-400 h-full transition-all" style={{ width: `${eficienciaGlobal}%` }} />
                                    </div>
                                </div>
                                <div className="p-3.5 bg-[#09090b] border border-zinc-800/60 rounded-xl text-[11px]">
                                    <div className="flex justify-between items-center">
                                        <span className="text-zinc-500">Ventana Ideal:</span>
                                        <span className="text-emerald-500 font-black bg-emerald-500/5 px-2 py-0.5 border border-emerald-500/10 rounded-md truncate">
                                            {escanearHuecosEquipoDinámico()}
                                        </span>
                                    </div>
                                </div>
                                <div className="space-y-1 bg-[#09090b] border border-zinc-800 p-2.5 rounded-xl min-h-[110px]">
                                    <span className="text-[9px] text-zinc-600 font-bold block mb-1">AUDIT_LOG_STREAM</span>
                                    {historialActividad.map((log, i) => (<p key={i} className="text-zinc-600 text-[9px] truncate">&gt; {log}</p>))}
                                </div>
                            </div>
                        </div>

                        {/* ACCIÓN BARRA INFERIOR AVANZADA RESPONSIVA */}
                        <div className="absolute bottom-0 left-0 right-0 p-4 md:p-6 bg-gradient-to-t from-[#09090b] via-[#09090b]/95 to-transparent z-20 pb-8 lg:pb-6">
                            <form onSubmit={handleAddTaskBar} className="max-w-3xl mx-auto border p-3 rounded-2xl shadow-2xl flex flex-col gap-2.5 bg-[#121214] border-zinc-800/90 font-mono relative z-30">
                                <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
                                    <input value={inputText} onChange={(e) => setInputText(e.target.value)} placeholder="Nuevo post-it general para enviar al clúster..." className="flex-1 min-w-[180px] bg-transparent border-none focus:outline-none text-xs text-white placeholder-zinc-700" />
                                    <div className="flex items-center space-x-2 shrink-0 w-full sm:w-auto justify-between sm:justify-end">
                                        <input type="date" value={inputFecha} onChange={(e) => setInputFecha(e.target.value)} className="text-[10px] px-2 py-1 rounded-lg border bg-transparent border-zinc-800 text-zinc-400" />
                                        <select value={priorityBar} onChange={(e: any) => setPriorityBar(e.target.value)} className="text-[10px] px-2 py-1 rounded-lg border bg-transparent border-zinc-800 text-zinc-400">
                                            <option value="baja">Baja</option>
                                            <option value="media">Media</option>
                                            <option value="alta">Alta</option>
                                        </select>
                                        <button type="submit" className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-1.5 rounded-xl text-xs font-black transition-all">PUSH</button>
                                    </div>
                                </div>
                                <input value={inputDesc} onChange={(e) => setInputDesc(e.target.value)} placeholder="Especificaciones, apuntes o detalles del entregable grupal..." className="bg-transparent border-none focus:outline-none text-[11px] placeholder-zinc-700 text-zinc-400 px-0.5" />
                            </form>
                        </div>
                    </div>
                )}

                {/* MODAL PIN VERIFICADOR (Z-50) */}
                {grupoSeleccionado && (
                    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-100">
                        <div className="absolute inset-0 pointer-events-none opacity-[0.03] bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:24px_24px] z-0" />
                        <form onSubmit={handleValidarYEntrar} className="w-full max-w-xs bg-[#121214] border border-zinc-800 p-6 rounded-2xl shadow-2xl text-center space-y-4 font-mono relative z-10">
                            <Lock className="w-6 h-6 text-indigo-400 mx-auto" />
                            <div>
                                <h3 className="text-xs font-black uppercase text-zinc-200">Seguridad del Clúster</h3>
                                <p className="text-[9px] text-zinc-500 mt-0.5">Ingresa el PIN para desbloquear: <b className="text-indigo-400">{grupoSeleccionado.nombre}</b></p>
                            </div>
                            <input required autoFocus type="password" value={passwordVerificar} onChange={(e) => setPasswordVerificar(e.target.value)} placeholder="••••" className="w-full bg-[#09090b] border border-zinc-800 p-3 rounded-xl text-center text-white font-bold tracking-widest focus:border-indigo-500 outline-none text-xs" />
                            {errorPortal && <p className="text-[10px] text-red-400 font-bold">{errorPortal}</p>}
                            <div className="flex gap-2 pt-1 text-[10px] font-bold">
                                <button type="button" onClick={() => { setGrupoSeleccionado(null); setErrorPortal(null); setPasswordVerificar(''); }} className="flex-1 py-2 bg-zinc-900 border border-zinc-800 text-zinc-500 rounded-xl">CANCELAR</button>
                                <button type="submit" className="flex-1 py-2 bg-indigo-600 text-white rounded-xl">ACCEDER</button>
                            </div>
                        </form>
                    </div>
                )}

                {/* MODAL DEBATE GRUPAL AVANZADO (Z-50) */}
                {selectedTask && (
                    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <div className="absolute inset-0 pointer-events-none opacity-[0.03] bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:24px_24px] z-0" />
                        <div className="w-full max-w-xl border rounded-2xl overflow-hidden flex flex-col h-[520px] shadow-2xl font-mono bg-[#121214] border-zinc-800 animate-in zoom-in-95 duration-100 relative z-10">
                            <div className="p-4 border-b flex justify-between items-center bg-[#0c0c0e] border-zinc-800">
                                <div className="truncate max-w-[85%]">
                                    <span className={`text-[9px] px-2 py-0.5 rounded font-bold uppercase border block w-max mb-1 ${getPriorityStyles(selectedTask.category)}`}>{selectedTask.category || 'baja'}</span>
                                    <h3 className="text-xs font-black tracking-tight text-white truncate">{selectedTask.title}</h3>
                                </div>
                                <button type="button" onClick={() => setSelectedTask(null)} className="text-zinc-500 hover:text-zinc-300"><X className="w-4 h-4" /></button>
                            </div>

                            <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0 bg-zinc-950/20">
                                <div>
                                    <span className="text-[9px] text-zinc-500 uppercase block mb-1">Especificación:</span>
                                    <p className="text-xs p-3 rounded-xl border bg-zinc-900/60 border-zinc-800 text-zinc-300 leading-relaxed whitespace-pre-wrap">{selectedTask.description}</p>
                                </div>

                                <div>
                                    <span className="text-[9px] text-zinc-500 uppercase block mb-1.5">Muro de Debate del Equipo:</span>
                                    <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
                                        {!selectedTask.comments_log || !Array.isArray(selectedTask.comments_log) || selectedTask.comments_log.length === 0 ? (
                                            <p className="text-[10px] text-zinc-600 italic p-2">No hay apuntes grupales. Inicia el debate abajo.</p>
                                        ) : (
                                            selectedTask.comments_log.map((c: any) => (
                                                <div key={c.id || Math.random()} className="p-2.5 rounded-lg border bg-[#09090b] border-zinc-800/80 text-[11px]">
                                                    <div className="flex justify-between items-center mb-1 text-[9px] font-bold">
                                                        <span className="text-indigo-400">@{c.autor}</span>
                                                        <span className="text-zinc-500 text-[8px]">{c.fecha}</span>
                                                    </div>
                                                    <p className="text-zinc-300 leading-normal">{c.texto}</p>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </div>

                            <form onSubmit={handleEnviarComentario} className="p-3 border-t flex gap-2 items-center bg-[#0c0c0e] border-zinc-800 relative z-20">
                                <input value={nuevoComentario} onChange={(e) => setNuevoComentario(e.target.value)} placeholder={`Escribir nota para ID Tarea: ${String(selectedTask.id).slice(0, 5)}...`} className="flex-1 bg-transparent border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none" />
                                <button type="submit" className="bg-indigo-600 hover:bg-indigo-500 text-white p-2 rounded-lg"><Send className="w-3.5 h-3.5" /></button>
                            </form>
                        </div>
                    </div>
                )}

            </div>
        </div>
    );
}