"use client";
import React, { useState, useEffect, useRef } from 'react';
import {
  Calendar, Users, BookOpen, Trash2, Terminal, Activity, Sun, Moon,
  Send, Sparkles, Clock, Briefcase, Plus, Mic, Settings, X, CheckCircle2, BellOff, BellRing, Menu, LayoutGrid
} from 'lucide-react';
import Link from 'next/link';
import { supabase } from '../lib/supabase';

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function MultiAgendaProPage() {
  const [tareas, setTareas] = useState<any[]>([]);
  const [visualMode, setVisualMode] = useState<'dark' | 'light'>('dark');

  // 📱 INTERFAZ MULTI-DESPLIZANTE: Estado para abrir/cerrar el menú de navegación modular
  const [isNavExpanded, setIsNavExpanded] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme-epe-ai');
    if (savedTheme && (savedTheme === 'dark' || savedTheme === 'light')) {
      setVisualMode(savedTheme);
    }
  }, []);

  const toggleVisualMode = () => {
    setVisualMode(prev => {
      const newTheme = prev === 'dark' ? 'light' : 'dark';
      localStorage.setItem('theme-epe-ai', newTheme);
      window.dispatchEvent(new Event('theme-epe-ai-change'));
      return newTheme;
    });
  };

  useEffect(() => {
    const handleStorageChange = () => {
      const savedTheme = localStorage.getItem('theme-epe-ai');
      if (savedTheme && (savedTheme === 'dark' || savedTheme === 'light')) {
        setVisualMode(savedTheme);
      }
    };
    window.addEventListener('theme-epe-ai-change', handleStorageChange);
    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('theme-epe-ai-change', handleStorageChange);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);
  const [loading, setLoading] = useState(true);

  // Carpetas Operativas
  const [agendas, setAgendas] = useState<string[]>(['Mi Agenda', 'Estudio', 'Trabajo', 'Hogar']);
  const [agendaActiva, setAgendaActiva] = useState<string>('Mi Agenda');
  const [nuevaAgendaNombre, setNuevaAgendaNombre] = useState('');
  const [mostrarCreador, setMostrarCreador] = useState(false);

  // Consola de Comandos IA
  const [comando, setComando] = useState('');
  const [statusIA, setStatusIA] = useState<'idle' | 'processing' | 'success'>('idle');
  const [logIA, setLogIA] = useState('Consola lista para recibir instrucciones.');

  const [isManualUrgent, setIsManualUrgent] = useState(false);
  const [escribiendoVoz, setEscribiendoVoz] = useState(false);
  const recognitionRef = useRef<any>(null);
  const isListeningRef = useRef(false);

  const [isSubscribed, setIsSubscribed] = useState(false);
  const [alertOffsetMinutes, setAlertOffsetMinutes] = useState(30);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  // Registrar Service Worker
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then(reg => console.log('SW registered!', reg))
        .catch(err => console.error('SW register error', err));
    }
  }, []);

  const toggleNotificaciones = async () => {
    if (!('serviceWorker' in navigator)) return alert('Service Worker no soportado en este navegador');
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();

      if (isSubscribed) {
        if (subscription) {
          const subJSON = subscription.toJSON();
          await supabase.from('push_subscriptions').delete().eq('endpoint', subJSON.endpoint);
          await subscription.unsubscribe();
        }
        setIsSubscribed(false);
      } else {
        const publicVapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
        if (!publicVapidKey) return alert('No se encontró NEXT_PUBLIC_VAPID_PUBLIC_KEY');

        const newSubscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicVapidKey)
        });

        const subJSON = newSubscription.toJSON();
        const { error } = await supabase.from('push_subscriptions').upsert([{
          endpoint: subJSON.endpoint,
          p256dh: subJSON.keys?.p256dh,
          auth: subJSON.keys?.auth
        }], { onConflict: 'endpoint' });

        if (error) throw error;
        setIsSubscribed(true);
      }
    } catch (error) {
      console.error('Error al cambiar estado de notificaciones:', error);
      alert('Hubo un error al configurar las alertas.');
    }
  };

  useEffect(() => {
    fetchData();

    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        recognitionRef.current = new SpeechRecognition();
        recognitionRef.current.lang = 'es-ES';
        recognitionRef.current.continuous = true;
        recognitionRef.current.interimResults = false;

        recognitionRef.current.onresult = (event: any) => {
          const transcript = event.results[event.results.length - 1][0].transcript;
          setComando(prev => prev ? `${prev} ${transcript}` : transcript);
          setLogIA("Dictado capturado: " + transcript);
        };

        recognitionRef.current.onend = () => {
          if (isListeningRef.current) {
            try {
              recognitionRef.current?.start();
            } catch (e) { }
          } else {
            setEscribiendoVoz(false);
          }
        };

        recognitionRef.current.onerror = (event: any) => {
          if (event.error === 'network' || event.error === 'not-allowed') {
            isListeningRef.current = false;
            setLogIA("Error fatal de micro: " + event.error);
            setEscribiendoVoz(false);
          }
        };
      }
    }

    const channel = supabase
      .channel('realtime-multi-agenda')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'eventos' }, () => {
        fetchData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      const totalCurrentMinutes = now.getHours() * 60 + now.getMinutes();

      tareas.forEach(tarea => {
        if (tarea.is_critical && tarea.status !== 'completado' && tarea.time) {
          const [h, m] = tarea.time.split(':').map(Number);
          const totalTaskMinutes = h * 60 + m;

          if (totalTaskMinutes - totalCurrentMinutes === alertOffsetMinutes) {
            try {
              const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = 'sawtooth';
              osc.frequency.setValueAtTime(880, ctx.currentTime);
              osc.frequency.setValueAtTime(1100, ctx.currentTime + 0.2);
              gain.gain.setValueAtTime(0.2, ctx.currentTime);
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + 1);
            } catch (e) { }

            try {
              const speech = new SpeechSynthesisUtterance(`Alerta. La misión crítica "${tarea.title}" vence en ${alertOffsetMinutes} minutos.`);
              speech.lang = 'es-ES';
              window.speechSynthesis.speak(speech);
            } catch (e) { }
          }
        }
      });
    }, 60000);
    return () => clearInterval(interval);
  }, [tareas, alertOffsetMinutes]);

  const fetchData = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('eventos')
      .select('*')
      .is('equipo_id', null);

    if (data && !error) {
      setTareas(data);
      const agendasDetectadas = data
        .map((t: any) => t.agenda_name)
        .filter((name: string) => name && name.trim() !== '');

      const listaUnica = Array.from(new Set(['Mi Agenda', 'Estudio', 'Trabajo', 'Hogar', ...agendasDetectadas]));
      setAgendas(listaUnica);
    }
    setLoading(false);
  };

  const handleCrearAgenda = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevaAgendaNombre.trim()) return;
    const nombre = nuevaAgendaNombre.trim();
    if (!agendas.includes(nombre)) {
      setAgendas(prev => [...prev, nombre]);
    }
    setAgendaActiva(nombre);
    setNuevaAgendaNombre('');
    setMostrarCreador(false);
  };

  const toggleVoz = () => {
    if (isListeningRef.current) {
      isListeningRef.current = false;
      recognitionRef.current?.stop();
      setEscribiendoVoz(false);
      setLogIA("Consola lista.");
    } else {
      isListeningRef.current = true;
      setComando('');
      try { recognitionRef.current?.start(); } catch (e) { }
      setEscribiendoVoz(true);
      setLogIA("Escuchando de forma continua... (Presiona para parar)");
    }
  };

  const handleProcesarComando = async (e: React.FormEvent) => {
    e.preventDefault();
    const textoValidado = comando.trim();
    if (!textoValidado) return;

    setStatusIA('processing');
    setLogIA(`Procesando lenguaje natural en [${agendaActiva}]...`);
    setComando('');

    setTimeout(async () => {
      let horaFormateada = "12:00";
      let tituloLimpio = textoValidado;
      const textoMinusculas = textoValidado.toLowerCase();

      const horasLiterales: { [key: string]: string } = {
        "una": "01", "dos": "02", "tres": "03", "cuatro": "04", "cinco": "05",
        "seis": "06", "siete": "07", "ocho": "08", "nueve": "09", "diez": "10",
        "once": "11", "doce": "12"
      };

      let horaDetectadaNum = -1;
      let minutosDetectadosStr = "00";
      let esPm = textoMinusculas.includes("tarde") || textoMinusculas.includes("noche") || textoMinusculas.includes("pm");

      Object.keys(horasLiterales).forEach((palabra) => {
        if (new RegExp(`\\b${palabra}\\b`).test(textoMinusculas)) {
          horaDetectadaNum = parseInt(horasLiterales[palabra], 10);
          if (textoMinusculas.includes("media")) minutosDetectadosStr = "30";
        }
      });

      if (horaDetectadaNum === -1) {
        const expresionHora = /(\d{1,2})(?::(\d{2}))?\s*([ap]\.?m\.?)?/i;
        const tieneHora = textoValidado.match(expresionHora);
        if (tieneHora) {
          horaDetectadaNum = parseInt(tieneHora[1], 10);
          minutosDetectadosStr = tieneHora[2] || "00";
          if (tieneHora[3]) {
            const indicador = tieneHora[3].toLowerCase().replace(/\./g, '');
            if (indicador === 'pm') esPm = true;
          }
        }
      }

      if (horaDetectadaNum !== -1) {
        if (esPm && horaDetectadaNum < 12) horaDetectadaNum += 12;
        else if (!esPm && horaDetectadaNum === 12) horaDetectadaNum = 0;
        horaFormateada = `${horaDetectadaNum.toString().padStart(2, '0')}:${minutosDetectadosStr}`;
      }

      const esCritico = isManualUrgent || textoMinusculas.includes('urgente') || textoMinusculas.includes('examen') || textoMinusculas.includes('jefe') || textoMinusculas.includes('critico');
      setIsManualUrgent(false);

      let categoryContext = 'personal';
      if (agendaActiva === 'Estudio' || tituloLimpio.toLowerCase().includes('tecsup') || tituloLimpio.toLowerCase().includes('usil')) {
        categoryContext = 'académico';
      } else if (agendaActiva === 'Trabajo' || tituloLimpio.toLowerCase().includes('jefe') || tituloLimpio.toLowerCase().includes('laboral')) {
        categoryContext = 'laboral';
      }

      const { error } = await supabase.from('eventos').insert([
        {
          title: tituloLimpio,
          time: horaFormateada,
          status: 'pendiente',
          type: categoryContext,
          agenda_name: agendaActiva,
          category: esCritico ? 'alta' : 'general',
          is_critical: esCritico,
          fecha_limite: new Date().toISOString().split('T')[0]
        }
      ]);

      if (!error) {
        setStatusIA('success');
        setLogIA(`Misión inyectada: "${tituloLimpio}" asignado a las ${horaFormateada}.`);
        fetchData();
      }

      setTimeout(() => {
        setStatusIA('idle');
        setLogIA('Consola lista para recibir instrucciones.');
      }, 2500);
    }, 400);
  };

  const toggleCompletar = async (id: string, estadoActual: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const nuevoEstado = estadoActual === 'completado' ? 'pendiente' : 'completado';
    await supabase.from('eventos').update({ status: nuevoEstado }).eq('id', id);
    fetchData();
  };

  const handleEliminarTarea = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm('¿Seguro que deseas eliminar esta misión del sistema?')) return;
    await supabase.from('eventos').delete().eq('id', id);
    fetchData();
  };

  const handleActualizarHora = async (id: string, nuevaHora: string) => {
    if (!nuevaHora) return;
    if (!window.confirm(`¿Confirmas el cambio de horario a las ${nuevaHora}?`)) return;
    await supabase.from('eventos').update({ time: nuevaHora }).eq('id', id);
    fetchData();
  };

  const tareasDeAgendaActiva = tareas.filter(t => (t.agenda_name || 'Mi Agenda') === agendaActiva);
  const totalGlobal = tareas.length;
  const completadasGlobal = tareas.filter(t => t.status === 'completado').length;
  const eficienciaGlobal = totalGlobal > 0 ? Math.round((completadasGlobal / totalGlobal) * 100) : 0;

  const obtenerHuecoLibre = () => {
    const pendientes = tareas.filter(t => t.status !== 'completado' && t.time);
    if (pendientes.length === 0) return "Día despejado de misiones.";
    return "Revisa tus bloques operativos laterales.";
  };

  const theme = {
    bgGlobal: visualMode === 'dark' ? 'bg-[#09090b]' : 'bg-[#fdfcfb]',
    textMain: visualMode === 'dark' ? 'text-zinc-100' : 'text-zinc-900',
    sidebarBg: visualMode === 'dark' ? 'bg-[#0c0c0e] border-zinc-800' : 'bg-[#ffffff] border-stone-300 shadow-sm',
    headerBg: visualMode === 'dark' ? 'bg-[#09090b]/80 backdrop-blur-md border-zinc-800/80' : 'bg-[#ffffff]/90 backdrop-blur-md border-stone-300/80',
    cardBg: visualMode === 'dark' ? 'bg-[#121214] border-[#1f1f23]' : 'bg-[#ffffff] border-2 border-zinc-900 shadow-sm',
    inputBg: visualMode === 'dark' ? 'bg-[#121214] border-zinc-800 text-zinc-100 placeholder-zinc-600' : 'bg-[#fdfcfb] border-stone-300 text-stone-800 placeholder-stone-400',
    panelRightBg: visualMode === 'dark' ? 'bg-[#0c0c0e]/60 border-zinc-800' : 'bg-[#fcfaf8] border-stone-300',
    pillBg: visualMode === 'dark' ? 'bg-[#121214] text-zinc-400 border-zinc-800/80' : 'bg-white text-zinc-800 border-2 border-zinc-900 shadow-sm',
    taskIconBg: visualMode === 'dark' ? 'bg-[#09090b] border-zinc-800 text-zinc-500' : 'bg-white border-2 border-zinc-900 text-indigo-600',
    taskPillBg: visualMode === 'dark' ? 'bg-[#09090b] border-zinc-800 text-zinc-500' : 'bg-amber-100 border-2 border-zinc-900 text-amber-900',
    consoleBtnBg: visualMode === 'dark' ? 'bg-[#121214] text-zinc-500 border-zinc-800' : 'bg-white text-zinc-700 border-2 border-zinc-900 shadow-sm',
    badgeBg: visualMode === 'dark' ? 'bg-[#09090b] border-zinc-800 text-zinc-300' : 'bg-white border-2 border-zinc-900 text-zinc-900 shadow-sm',
    statsCardBg: visualMode === 'dark' ? 'bg-[#121214] border-zinc-800/60' : 'bg-white border-stone-300 shadow-sm',
    progressBarBg: visualMode === 'dark' ? 'bg-[#09090b] border-zinc-800/40' : 'bg-stone-100 border-stone-300'
  };

  return (
    <div className={`flex h-screen ${theme.bgGlobal} transition-colors duration-300 overflow-hidden font-sans antialiased relative`}>
      <div className={`absolute inset-0 pointer-events-none ${visualMode === 'dark' ? 'bg-[radial-gradient(#27272a_1px,transparent_1px)] opacity-40' : 'bg-[radial-gradient(#d6d3d1_1px,transparent_1px)] opacity-60'} [background-size:20px_20px]`} />

      {/* 💻 SIDEBAR PERSISTENTE - SOLO VISIBLE EN ESCRITORIO (DEKSTOP) */}
      <aside className={`w-64 ${theme.sidebarBg} border-r hidden lg:flex flex-col justify-between shrink-0 z-20`}>
        <div>
          <div className="h-16 flex items-center space-x-3 px-6 border-b border-zinc-800/60">
            <div className="w-7 h-7 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center shadow-sm">
              <Terminal className="w-4 h-4 text-zinc-100 stroke-[2.2]" />
            </div>
            <span className={`text-xs font-bold tracking-widest uppercase font-mono ${theme.textMain}`}>EPE.AI CLOUD</span>
          </div>

          <nav className="p-4 space-y-1.5 mt-4">
            <Link href="/" className={`flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm transition-all border ${visualMode === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white shadow-sm' : 'bg-orange-100 border-2 border-zinc-900 text-orange-900'}`}>
              <Calendar className="w-4 h-4 text-indigo-400" /> <span>Mi Agenda</span>
            </Link>
            <Link href="/equipo" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-zinc-400 hover:text-zinc-200">
              <Users className="w-4 h-4" /> <span>Workspace Grupal</span>
            </Link>
            <Link href="/estudio" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-zinc-400 hover:text-zinc-200">
              <BookOpen className="w-4 h-4" /> <span>Herramientas Académicas</span>
            </Link>
            <Link href="/analisis" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-zinc-400 hover:text-zinc-200">
              <Activity className="w-4 h-4" /> <span>Análisis</span>
            </Link>
          </nav>
        </div>
      </aside>

      {/* ÁREA DE CONTENIDO */}
      <div className="flex-1 flex flex-col min-w-0 relative">

        {/* HEADER GENERAL DE LA APP */}
        <header className={`h-16 border-b ${theme.headerBg} flex items-center justify-between px-4 md:px-6 shrink-0 z-30 transition-all duration-300 sticky top-0`}>
          <div className="flex items-center space-x-3">

            {/* 📱 INTERFAZ MÓVIL DESLIZANTE SÚPER MODULAR COMPACTA (Sustituye colapso de foto) */}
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
                <Link href="/" className="p-2 bg-zinc-800 text-white rounded-lg" title="Agenda"><Calendar className="w-3.5 h-3.5" /></Link>
                <Link href="/equipo" className="p-2 text-zinc-500 hover:text-white" title="Workspace"><Users className="w-3.5 h-3.5" /></Link>
                <Link href="/estudio" className="p-2 text-zinc-500 hover:text-white" title="Estudio"><BookOpen className="w-3.5 h-3.5" /></Link>
                <Link href="/analisis" className="p-2 text-zinc-500 hover:text-white" title="Análisis"><Activity className="w-3.5 h-3.5" /></Link>
              </div>
            </div>

            <h1 className={`text-xs font-bold font-mono tracking-wider uppercase ${theme.textMain}`}>Panel Multi-Agenda Integrado</h1>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => toggleVisualMode()} className="p-2 rounded-xl border border-zinc-800 text-zinc-400 bg-[#121214]"><Sun className="w-4 h-4" /></button>
            <button onClick={() => setShowSettingsModal(true)} className="p-2 rounded-xl border border-zinc-800 bg-[#121214] text-zinc-400"><Settings className="w-4 h-4" /></button>
            <button onClick={toggleNotificaciones} className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-[10px] font-mono border ${isSubscribed ? 'text-emerald-400 border-emerald-900/50' : 'text-zinc-500 border-zinc-800'}`}>
              {isSubscribed ? <BellRing className="w-3 h-3 animate-bounce" /> : <BellOff className="w-3 h-3" />}
              <span className="hidden sm:inline">{isSubscribed ? 'Alertas' : 'Apagadas'}</span>
            </button>
          </div>
        </header>

        {/* CONTENEDOR FLUIDO RESPONSIVO */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">

          {/* COLUMNA IZQUIERDA: MISIONES */}
          <div className="flex-1 flex flex-col justify-between p-4 md:p-6 relative border-b lg:border-b-0 border-zinc-800/40">
            <div className="flex-1 space-y-5">

              {/* VISTA DE CARPETAS DE TRABAJO */}
              <div className="space-y-2.5">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-mono font-bold text-zinc-500 uppercase">Carpetas (Vista Única)</span>
                  <button type="button" onClick={() => setMostrarCreador(!mostrarCreador)} className="px-2.5 py-1 text-[10px] font-mono font-black text-indigo-400 bg-indigo-950/30 border border-indigo-900/50 rounded-xl flex items-center gap-1">
                    <Plus className="w-3 h-3" /> Nueva Carpeta
                  </button>
                </div>

                {mostrarCreador && (
                  <form onSubmit={handleCrearAgenda} className={`flex gap-2 p-2 rounded-xl border ${theme.statsCardBg}`}>
                    <input autoFocus type="text" value={nuevaAgendaNombre} onChange={(e) => setNuevaAgendaNombre(e.target.value)} placeholder="Nombre carpeta..." className={`flex-1 px-3 py-1.5 rounded-lg border text-xs font-mono focus:outline-none ${theme.inputBg}`} />
                    <button type="submit" className="bg-indigo-600 text-white text-xs px-3 rounded-lg font-mono font-bold">Agregar</button>
                  </form>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {agendas.map((name) => {
                    const urgentes = tareas.filter(t => (t.agenda_name || 'Mi Agenda') === name && t.is_critical && t.status !== 'completado').length;
                    return (
                      <button key={name} type="button" onClick={() => setAgendaActiva(name)} className={`px-3 py-1.5 text-xs font-mono font-bold rounded-xl border transition-all ${agendaActiva === name ? 'bg-indigo-600 text-white border-indigo-500 shadow-md' : theme.pillBg}`}>
                        <span>📁 {name}</span>
                        {urgentes > 0 && <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* LISTADO INTERACTIVO */}
              <div className="pt-3 space-y-2.5">
                <div className="flex justify-between items-center px-0.5">
                  <h3 className="text-xs font-bold uppercase text-zinc-400 font-mono">Misiones en [{agendaActiva}]</h3>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${theme.badgeBg}`}>{tareasDeAgendaActiva.length} items</span>
                </div>

                {tareasDeAgendaActiva.length === 0 ? (
                  <div className="text-center py-16 border border-dashed border-zinc-800 rounded-2xl text-zinc-500 font-mono text-xs">
                    [SISTEMA EN ESPERA] INYECTA UNA MISIÓN EN LA CONSOLA PARA ENCENDER EL CLÚSTER.
                  </div>
                ) : (
                  tareasDeAgendaActiva.map((tarea) => (
                    <div key={tarea.id} className={`p-4 rounded-2xl border ${theme.cardBg} flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${tarea.is_critical && tarea.status !== 'completado' ? 'border-l-2 border-l-red-500' : ''}`}>
                      <div className="flex items-center space-x-4 min-w-0 flex-1">
                        <button type="button" onClick={(e) => toggleCompletar(tarea.id, tarea.status, e)} className={`p-2 rounded-xl border shrink-0 ${tarea.status === 'completado' ? 'bg-indigo-600 text-white border-indigo-500' : theme.taskIconBg}`}>
                          <Clock className="w-4 h-4" />
                        </button>
                        <div className="min-w-0 flex-1">
                          <h4 className={`text-sm font-bold truncate ${tarea.status === 'completado' ? 'line-through text-zinc-600' : theme.textMain}`}>{tarea.title}</h4>
                          <div className="flex items-center gap-1 mt-0.5">
                            <span className="text-[10px]">🕒</span>
                            <input type="time" defaultValue={tarea.time} onBlur={(e) => handleActualizarHora(tarea.id, e.target.value)} className="bg-transparent border-none text-[10px] font-mono focus:outline-none p-0 cursor-pointer text-zinc-500" />
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-end space-x-2 shrink-0 font-mono">
                        {tarea.is_critical && tarea.status !== 'completado' && <span className="text-[8px] bg-red-950 border border-red-800 text-red-400 font-black px-2 py-0.5 rounded animate-pulse">URGENTE</span>}
                        <span className={`text-[9px] font-bold px-2 py-0.5 rounded border uppercase ${theme.taskPillBg}`}>{tarea.type}</span>
                        <button type="button" onClick={(e) => handleEliminarTarea(tarea.id, e)} className="p-1.5 text-zinc-600 hover:text-red-400"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* CONSOLA INFERIOR DE COMANDOS */}
            <div className="mt-4 pt-4 border-t border-zinc-800/60 pb-16 lg:pb-0">
              <form onSubmit={handleProcesarComando} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <div className="flex gap-2 w-full sm:w-auto shrink-0">
                  <button type="button" onClick={toggleVoz} className={`p-3 rounded-xl flex-1 sm:flex-initial flex justify-center ${escribiendoVoz ? 'bg-red-600 animate-pulse' : 'bg-zinc-800'}`}><Mic className="w-4 h-4 text-white" /></button>
                  <button type="button" onClick={() => setIsManualUrgent(!isManualUrgent)} className={`p-3 rounded-xl text-xs font-mono font-bold uppercase flex-1 sm:flex-initial border ${isManualUrgent ? 'bg-red-600 text-white' : theme.consoleBtnBg}`}>🔥 Urgente</button>
                </div>
                <div className="relative flex-1 w-full sm:w-auto">
                  <input type="text" value={comando} onChange={(e) => setComando(e.target.value)} placeholder={`Mandar comando a [${agendaActiva}]...`} className={`w-full pl-4 pr-12 py-3.5 rounded-2xl border text-xs font-mono focus:outline-none ${theme.inputBg}`} />
                  <button type="submit" className="absolute right-2 top-2 p-1.5 bg-zinc-800 border border-zinc-700 text-zinc-100 rounded-xl"><Send className="w-4 h-4" /></button>
                </div>
              </form>
              <div className="mt-2.5 flex items-center space-x-2 text-[10px] font-mono text-zinc-500">
                <Sparkles className={`w-3.5 h-3.5 ${statusIA === 'processing' ? 'animate-spin text-indigo-400' : 'text-zinc-500'}`} />
                <span>{logIA}</span>
              </div>
            </div>
          </div>

          {/* RENDIMIENTO EXPRÉS LATERAL */}
          <div className={`w-full lg:w-80 ${theme.panelRightBg} border-t lg:border-t-0 lg:border-l p-4 md:p-6 flex flex-col space-y-6 font-mono overflow-y-visible lg:overflow-y-auto pb-24 lg:pb-6`}>
            <h3 className="text-xs font-bold uppercase text-zinc-500 flex items-center gap-1.5"><Activity className="w-4 h-4 text-indigo-400" /> Rendimiento Exprés</h3>

            <div className={`p-4 rounded-2xl border space-y-2 ${theme.statsCardBg}`}>
              <div className="flex justify-between text-[11px] font-bold">
                <span className="text-zinc-500">Eficiencia Global</span>
                <span className={theme.textMain}>{eficienciaGlobal}%</span>
              </div>
              <div className={`w-full h-2 rounded-full overflow-hidden border ${theme.progressBarBg}`}>
                <div className="bg-gradient-to-r from-indigo-500 to-emerald-400 h-full transition-all" style={{ width: `${eficienciaGlobal}%` }} />
              </div>
            </div>

            {/* ESTATUS POR CARPETAS */}
            <div className={`p-4 rounded-2xl border space-y-3.5 ${theme.statsCardBg}`}>
              <span className="text-[10px] text-zinc-500 font-bold uppercase block tracking-wider">Estatus por Carpetas</span>
              {agendas.map(name => {
                const totalCarpeta = tareas.filter(t => (t.agenda_name || 'Mi Agenda') === name).length;
                const urgentesCarpeta = tareas.filter(t => (t.agenda_name || 'Mi Agenda') === name && t.is_critical && t.status !== 'completado').length;
                return (
                  <div key={name} className="flex items-center justify-between text-xs border-b border-zinc-800/20 pb-2.5 last:border-none last:pb-0">
                    <span className="text-zinc-400 truncate">📁 {name}</span>
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${theme.badgeBg}`}>{totalCarpeta}</span>
                      {urgentesCarpeta > 0 && <span className="text-[10px] font-black bg-red-950 border border-red-800/60 text-red-400 px-2 py-0.5 rounded animate-pulse">{urgentesCarpeta} 🔥</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      </div>

      {/* MODAL CONFIGURACIÓN DE ALARMA */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className={`w-full max-w-sm rounded-3xl border p-6 space-y-6 ${theme.cardBg} shadow-2xl`}>
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold font-mono uppercase text-zinc-100 flex items-center gap-2">Configurar Alarma</h3>
              <button onClick={() => setShowSettingsModal(false)} className="text-zinc-500"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3">
              <label className="text-xs font-bold text-zinc-400 font-mono block">Minutos de anticipación:</label>
              <input type="number" min="1" max="120" value={alertOffsetMinutes} onChange={(e) => setAlertOffsetMinutes(parseInt(e.target.value) || 0)} className="w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-3 text-sm text-zinc-100 focus:outline-none" />
            </div>
            <button onClick={() => setShowSettingsModal(false)} className="w-full py-3 bg-indigo-600 text-white font-bold rounded-xl text-xs font-mono">Guardar</button>
          </div>
        </div>
      )}

    </div>
  );
}