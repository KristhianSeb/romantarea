"use client";
import React, { useState, useEffect, useRef } from 'react';
import {
  Calendar, Users, BookOpen, Terminal, Sun, Moon,
  Send, Sparkles, Clock, Activity, Briefcase, GraduationCap, Home, Plus, Trash2, Mic, Bell, Settings, X, CheckCircle2, BellOff, BellRing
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
  const [visualMode, setVisualMode] = useState<'dark' | 'light'>('dark'); // Por defecto en el modo premium oscuro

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

  // Consola de Comandos IA (Quick-Entry)
  const [comando, setComando] = useState('');
  const [statusIA, setStatusIA] = useState<'idle' | 'processing' | 'success'>('idle');
  const [logIA, setLogIA] = useState('Consola lista para recibir instrucciones.');

  const [isManualUrgent, setIsManualUrgent] = useState(false);

  const [escribiendoVoz, setEscribiendoVoz] = useState(false);
  const recognitionRef = useRef<any>(null);
  const isListeningRef = useRef(false); // Ref maestro para el auto-restart

  const [isSubscribed, setIsSubscribed] = useState(false);

  // Alarma programada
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
        // Desactivar Notificaciones
        if (subscription) {
          const subJSON = subscription.toJSON();
          await supabase.from('push_subscriptions').delete().eq('endpoint', subJSON.endpoint);
          await subscription.unsubscribe();
        }
        setIsSubscribed(false);
      } else {
        // Activar Notificaciones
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
      alert('Hubo un error al configurar las alertas. Revisa los permisos de tu navegador.');
    }
  };

  // 2. El useEffect corregido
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
          setComando(prev => prev ? `${prev} ${transcript}` : transcript); // Anexamos sin borrar
          setLogIA("Dictado capturado: " + transcript);
        };

        recognitionRef.current.onend = () => {
          // El navegador apagó el micro por pausa de silencio o micro-corte.
          // Si el usuario no presionó "Stop", lo forzamos a encenderse de nuevo (Auto-Restart Infinito).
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
            // Solo errores fatales apagan el ciclo infinito
            isListeningRef.current = false;
            setLogIA("Error fatal de micro: " + event.error);
            setEscribiendoVoz(false);
          } else if (event.error !== 'no-speech') {
            setLogIA("Aviso de micro: " + event.error);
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

  // Monitor de Alarma Programada
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      const currentHours = now.getHours();
      const currentMinutes = now.getMinutes();
      const totalCurrentMinutes = currentHours * 60 + currentMinutes;

      tareas.forEach(tarea => {
        if (tarea.is_critical && tarea.status !== 'completado' && tarea.time) {
          const [h, m] = tarea.time.split(':').map(Number);
          const totalTaskMinutes = h * 60 + m;
          
          if (totalTaskMinutes - totalCurrentMinutes === alertOffsetMinutes) {
            // Disparar Alarma Sonora
            try {
              const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = 'sawtooth';
              osc.frequency.setValueAtTime(880, ctx.currentTime);
              osc.frequency.setValueAtTime(1100, ctx.currentTime + 0.2);
              osc.frequency.setValueAtTime(880, ctx.currentTime + 0.4);
              osc.frequency.setValueAtTime(1100, ctx.currentTime + 0.6);
              gain.gain.setValueAtTime(0.2, ctx.currentTime);
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + 1);
            } catch(e) {}
            
            // Voz
            try {
              const speech = new SpeechSynthesisUtterance(`Alerta. La misión crítica "${tarea.title}" vence en ${alertOffsetMinutes} minutos.`);
              speech.lang = 'es-ES';
              speech.rate = 1.1;
              window.speechSynthesis.speak(speech);
            } catch(e) {}
          }
        }
      });
    }, 60000); // Revisa cada 60 segundos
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

  // 3. Toggle de Voz Robusto (La lógica real)
  const toggleVoz = () => {
    if (isListeningRef.current) {
      isListeningRef.current = false; // Detiene el ciclo infinito
      recognitionRef.current?.stop();
      setEscribiendoVoz(false);
      setLogIA("Consola lista.");
    } else {
      isListeningRef.current = true; // Activa el ciclo infinito
      setComando('');
      try {
        recognitionRef.current?.start();
      } catch (e) {
        // Si ya estaba iniciado, no hacemos nada
      }
      setEscribiendoVoz(true);
      setLogIA("Escuchando de forma continua... (Presiona para parar)");
    }
  };

  // 🧠 PARSER DE IA COMPLETAMENTE CORREGIDO (Extrae horas literales y numéricas de forma exacta)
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

      // Diccionario inteligente para capturar horas expresadas de forma literal
      const horasLiterales: { [key: string]: string } = {
        "una": "01", "dos": "02", "tres": "03", "cuatro": "04", "cinco": "05",
        "seis": "06", "siete": "07", "ocho": "08", "nueve": "09", "diez": "10",
        "once": "11", "doce": "12"
      };

      let horaDetectadaNum = -1;
      let minutosDetectadosStr = "00";
      let esPm = textoMinusculas.includes("tarde") || textoMinusculas.includes("noche") || textoMinusculas.includes("pm");

      // 1. Validar si contiene números de hora literales como "cinco y media" o "diez de la noche"
      Object.keys(horasLiterales).forEach((palabra) => {
        if (new RegExp(`\\b${palabra}\\b`).test(textoMinusculas)) {
          horaDetectadaNum = parseInt(horasLiterales[palabra], 10);
          if (textoMinusculas.includes("media")) {
            minutosDetectadosStr = "30";
          }
        }
      });

      // 2. Si no es literal, buscar patrones numéricos estándar como "5pm", "17:00", "10"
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

      // Convertir al formato estándar de 24 horas del Clúster
      if (horaDetectadaNum !== -1) {
        if (esPm && horaDetectadaNum < 12) {
          horaDetectadaNum += 12;
        } else if (!esPm && horaDetectadaNum === 12) {
          horaDetectadaNum = 0;
        }
        horaFormateada = `${horaDetectadaNum.toString().padStart(2, '0')}:${minutosDetectadosStr}`;
      }

      // Limpieza semántica del título: Mantenemos la hora visible
      tituloLimpio = textoValidado.trim();

      if (!tituloLimpio) tituloLimpio = "Misión procesada por IA";

      // Clasificación automática de severidad
      const esCritico = isManualUrgent || textoMinusculas.includes('urgente') || textoMinusculas.includes('examen') || textoMinusculas.includes('jefe') || textoMinusculas.includes('critico');

      // Resetear toggle manual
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

        // 🚀 Disparar Alarma Sonora Invasiva, Notificación y Push si es urgente
        if (esCritico) {
          // 1. Alarma Sonora Invasiva con AudioContext
          try {
            const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(880, ctx.currentTime); // Tono agudo
            osc.frequency.setValueAtTime(1100, ctx.currentTime + 0.2); // Sube tono
            osc.frequency.setValueAtTime(880, ctx.currentTime + 0.4); // Baja
            osc.frequency.setValueAtTime(1100, ctx.currentTime + 0.6); // Sube
            
            gain.gain.setValueAtTime(0.2, ctx.currentTime);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 1);
          } catch(e) { console.error("Error al reproducir audio:", e); }

          // 2. Anuncio por Voz de la IA
          try {
            const speech = new SpeechSynthesisUtterance("Alerta. Nueva misión crítica registrada.");
            speech.lang = 'es-ES';
            speech.rate = 1.1;
            window.speechSynthesis.speak(speech);
          } catch(e) { console.error("Error en speech:", e); }

          // 3. Push Notification al Celular
          try {
            await fetch('/api/push', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                title: '🔥 MISIÓN URGENTE',
                body: `Se agregó: ${tituloLimpio} a las ${horaFormateada}`
              })
            });
          } catch (err) {
            console.error('Error al disparar push:', err);
          }
        }
      } else {
        setStatusIA('idle');
        setLogIA('Error de sincronización con la base de datos.');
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

  // 💎 PALETA PREMIUM DEFINITIVA (GRAFITO PROFUNDO + ACENTOS LIMA/INDIGO)
  const obtenerHuecoLibre = () => {
    const pendientes = tareas.filter(t => t.status !== 'completado' && t.time);
    if (pendientes.length === 0) return "Día despejado. No tienes misiones agendadas. Tu tiempo de bienestar está asegurado.";

    const horarios = pendientes.map(t => {
      const [h, m] = t.time.split(':').map(Number);
      return h * 60 + m;
    }).sort((a, b) => a - b);

    let huecoMaximo = 0;
    let inicioHueco = "";
    let finHueco = "";

    const ahora = new Date();
    const ahoraMins = ahora.getHours() * 60 + ahora.getMinutes();
    const futuras = horarios.filter(m => m > ahoraMins);

    if (futuras.length > 0) {
      const gapInicial = futuras[0] - ahoraMins;
      if (gapInicial >= 60) {
        huecoMaximo = gapInicial;
        inicioHueco = `${ahora.getHours().toString().padStart(2,'0')}:${ahora.getMinutes().toString().padStart(2,'0')}`;
        finHueco = `${Math.floor(futuras[0] / 60).toString().padStart(2,'0')}:${(futuras[0] % 60).toString().padStart(2,'0')}`;
      }

      for (let i = 0; i < futuras.length - 1; i++) {
        const gap = futuras[i + 1] - futuras[i];
        if (gap > huecoMaximo && gap >= 60) {
          huecoMaximo = gap;
          inicioHueco = `${Math.floor(futuras[i] / 60).toString().padStart(2,'0')}:${(futuras[i] % 60).toString().padStart(2,'0')}`;
          finHueco = `${Math.floor(futuras[i+1] / 60).toString().padStart(2,'0')}:${(futuras[i+1] % 60).toString().padStart(2,'0')}`;
        }
      }

      const ultima = futuras[futuras.length - 1];
      const limiteNoche = 23 * 60;
      if (limiteNoche - ultima > huecoMaximo && limiteNoche - ultima >= 60) {
        huecoMaximo = limiteNoche - ultima;
        inicioHueco = `${Math.floor(ultima / 60).toString().padStart(2,'0')}:${(ultima % 60).toString().padStart(2,'0')}`;
        finHueco = "23:00";
      }
    } else {
       return "Misiones finalizadas por hoy. Tiempo de desconexión activado.";
    }

    if (huecoMaximo > 0) {
      const horas = (huecoMaximo / 60).toFixed(1).replace('.0', '');
      return `Tienes un bloque libre de ${horas}h desde las ${inicioHueco} hasta las ${finHueco}. Úsalo sabiamente.`;
    }

    return "Agenda a tope. Enfócate en sacar las misiones actuales sin interrupción.";
  };

  const theme = {
    bgGlobal: visualMode === 'dark' ? 'bg-[#09090b]' : 'bg-[#fdfcfb]',
    textMain: visualMode === 'dark' ? 'text-zinc-100' : 'text-zinc-900',
    textSec: visualMode === 'dark' ? 'text-zinc-400' : 'text-zinc-600',
    sidebarBg: visualMode === 'dark' ? 'bg-[#0c0c0e] border-zinc-800' : 'bg-[#ffffff] border-stone-300 shadow-sm',
    headerBg: visualMode === 'dark' ? 'bg-[#09090b]/80 backdrop-blur-md border-zinc-800/80' : 'bg-[#ffffff]/90 backdrop-blur-md border-stone-300/80',
    cardBg: visualMode === 'dark' ? 'bg-[#121214] border-[#1f1f23] hover:border-zinc-700' : 'bg-[#ffffff] border-2 border-zinc-900 hover:border-indigo-600 shadow-sm transition-all duration-150',
    inputBg: visualMode === 'dark' ? 'bg-[#121214] border-zinc-800 text-zinc-100 placeholder-zinc-600 focus:border-indigo-500' : 'bg-[#fdfcfb] border-stone-300 text-stone-800 placeholder-stone-400 focus:border-indigo-500',
    panelRightBg: visualMode === 'dark' ? 'bg-[#0c0c0e]/60 border-zinc-800' : 'bg-[#fcfaf8] border-stone-300',
    pillBg: visualMode === 'dark' ? 'bg-[#121214] text-zinc-400 border-zinc-800/80 hover:text-zinc-200' : 'bg-white text-zinc-800 font-bold border-2 border-zinc-900 hover:text-zinc-950 shadow-sm',
    taskIconBg: visualMode === 'dark' ? 'bg-[#09090b] border-zinc-800 text-zinc-500 hover:border-zinc-700' : 'bg-white border-2 border-zinc-900 text-indigo-600 shadow-sm hover:bg-indigo-50',
    taskPillBg: visualMode === 'dark' ? 'bg-[#09090b] border-zinc-800 text-zinc-500' : 'bg-amber-100 border-2 border-zinc-900 text-amber-900',
    consoleBtnBg: visualMode === 'dark' ? 'bg-[#121214] text-zinc-500 border-zinc-800 hover:bg-zinc-800 hover:text-zinc-300' : 'bg-white text-zinc-700 border-2 border-zinc-900 hover:bg-zinc-100 shadow-sm',
    badgeBg: visualMode === 'dark' ? 'bg-[#09090b] border-zinc-800 text-zinc-300' : 'bg-white border-2 border-zinc-900 text-zinc-900 shadow-sm',
    statsCardBg: visualMode === 'dark' ? 'bg-[#121214] border-zinc-800/60' : 'bg-white border-stone-300 shadow-sm',
    progressBarBg: visualMode === 'dark' ? 'bg-[#09090b] border-zinc-800/40' : 'bg-stone-100 border-stone-300'
  };

  return (
    <div className={`flex h-screen ${theme.bgGlobal} transition-colors duration-300 overflow-hidden font-sans antialiased relative`}>
      {/* Patrón de puntos táctico */}
      <div className={`absolute inset-0 pointer-events-none ${visualMode === 'dark' ? 'bg-[radial-gradient(#27272a_1px,transparent_1px)] opacity-40' : 'bg-[radial-gradient(#d6d3d1_1px,transparent_1px)] opacity-60'} [background-size:20px_20px]`} />

      {/* SIDEBAR CENTRALIZADO */}
      <aside className={`w-64 ${theme.sidebarBg} border-r flex flex-col justify-between shrink-0 z-20 transition-all duration-300`}>
        <div>
          <div className="h-16 flex items-center space-x-3 px-6 border-b border-zinc-800/10 dark:border-zinc-800/60">
            <div className="w-7 h-7 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center shadow-sm">
              <Terminal className="w-4 h-4 text-zinc-100 stroke-[2.2]" />
            </div>
            <span className={`text-xs font-bold tracking-widest uppercase font-mono ${theme.textMain}`}>EPE.AI CLOUD</span>
          </div>

          <nav className="p-4 space-y-1.5 mt-4">
            <Link href="/" className={`flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm transition-all border ${visualMode === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white shadow-sm' : 'bg-orange-100 border-2 border-zinc-900 text-orange-900 shadow-[2px_2px_0px_0px_rgba(24,24,27,1)]'}`}>
              <Calendar className="w-4 h-4 text-indigo-400" /> <span>Mi Agenda</span>
            </Link>
            <Link href="/equipo" className={`flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm transition-all ${visualMode === 'dark' ? 'text-zinc-400 hover:text-zinc-200' : 'bg-white border-2 border-zinc-900 text-zinc-700 shadow-[2px_2px_0px_0px_rgba(24,24,27,1)] hover:bg-zinc-50'}`}>
              <Users className="w-4 h-4" /> <span>Workspace Grupal</span>
            </Link>
            <Link href="/estudio" className={`flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm transition-all ${visualMode === 'dark' ? 'text-zinc-400 hover:text-zinc-200' : 'bg-white border-2 border-zinc-900 text-zinc-700 shadow-[2px_2px_0px_0px_rgba(24,24,27,1)] hover:bg-zinc-50'}`}>
              <BookOpen className="w-4 h-4" /> <span>Herramientas Académicas</span>
            </Link>
            {/* NUEVO BOTÓN */}
            <Link href="/analisis" className={`flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm transition-all ${visualMode === 'dark' ? 'text-zinc-400 hover:text-zinc-200' : 'bg-white border-2 border-zinc-900 text-zinc-700 shadow-[2px_2px_0px_0px_rgba(24,24,27,1)] hover:bg-zinc-50'}`}>
              <Activity className="w-4 h-4" /> <span>Análisis</span>
            </Link>
          </nav>
        </div>
      </aside>

      {/* ÁREA DE TRABAJO PRINCIPAL */}
      <div className="flex-1 flex flex-col min-w-0 relative">

        {/* HEADER */}
        <header className={`h-16 border-b ${theme.headerBg} flex items-center justify-between px-6 shrink-0 z-10 transition-all duration-300`}>
          <div className="flex items-center space-x-4">
            <button type="button" onClick={toggleVisualMode} className={`p-2 rounded-xl border transition-all ${visualMode === 'dark' ? 'border-zinc-700/80 text-indigo-400 bg-[#121214] shadow-sm hover:bg-zinc-800' : 'border-zinc-200 text-indigo-400 bg-white hover:bg-stone-50 shadow-sm'}`}>
              {visualMode === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            <h1 className={`text-xs font-bold font-mono tracking-wider uppercase ${theme.textMain} hidden md:block`}>Panel Multi-Agenda Integrado</h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowSettingsModal(true)}
              className="p-2.5 rounded-xl border border-zinc-800 bg-[#121214] text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-all shadow-sm"
              title="Configurar Alarma"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button 
              onClick={toggleNotificaciones}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold font-mono transition-all border ${
                isSubscribed 
                ? visualMode === 'dark' ? 'bg-emerald-950/30 text-emerald-500 border-emerald-900/50 hover:bg-red-950/30 hover:text-red-400 hover:border-red-900/50 hover:line-through' : 'bg-emerald-50 text-emerald-600 border-emerald-200 hover:bg-red-50 hover:text-red-500 hover:line-through'
                : visualMode === 'dark' ? 'bg-zinc-800 text-zinc-500 border-zinc-700 hover:bg-emerald-950/50 hover:text-emerald-400 hover:border-emerald-900/50 shadow-sm' : 'bg-zinc-50 text-zinc-500 border-zinc-200 hover:bg-emerald-50 hover:text-emerald-600 shadow-sm'
              }`}
              title={isSubscribed ? "Click para silenciar" : "Click para activar"}
            >
              {isSubscribed ? <BellRing className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
              <span className="hidden sm:inline">
                {isSubscribed ? 'Alertas Activas' : <span className="line-through opacity-70">Alertas Apagadas</span>}
              </span>
            </button>
          </div>
        </header>

        {/* REJILLA DE TRABAJO */}
        <div className="flex-1 flex overflow-hidden">

          {/* SECCIÓN OPERATIVA (IZQUIERDA) */}
          <div className="flex-1 flex flex-col justify-between overflow-hidden p-6 relative">
            <div className="flex-1 overflow-y-auto space-y-5 pr-2">

              {/* CARPETAS OPERATIVAS */}
              <div className="space-y-2.5">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-mono font-bold text-zinc-500 uppercase tracking-widest">Carpetas de Trabajo (Vista Única)</span>
                  <button type="button" onClick={() => setMostrarCreador(!mostrarCreador)} className="px-2.5 py-1 text-[10px] font-mono font-black text-indigo-400 bg-indigo-950/30 border border-indigo-900/50 rounded-xl flex items-center gap-1.5 transition-all hover:bg-indigo-950/60">
                    <Plus className="w-3.5 h-3.5" /> Nueva Carpeta
                  </button>
                </div>

                {mostrarCreador && (
                  <form onSubmit={handleCrearAgenda} className={`flex gap-2 p-2 rounded-xl border animate-in fade-in duration-150 ${theme.statsCardBg}`}>
                    {/* CORREGIDO: Input con color de texto estricto y visible al escribir */}
                    <input autoFocus type="text" value={nuevaAgendaNombre} onChange={(e) => setNuevaAgendaNombre(e.target.value)} placeholder="Escribe el nombre de la carpeta..." className={`flex-1 px-3 py-1.5 rounded-lg border text-xs font-mono focus:outline-none focus:border-indigo-500 ${theme.inputBg}`} />
                    <button type="submit" className="bg-zinc-800 text-zinc-100 hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200 text-xs px-3.5 rounded-lg font-mono font-bold transition-all">Agregar</button>
                  </form>
                )}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {agendas.map((name) => {
                    const urgentes = tareas.filter(t => (t.agenda_name || 'Mi Agenda') === name && t.is_critical && t.status !== 'completado').length;
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setAgendaActiva(name)}
                        className={`px-3.5 py-1.5 text-xs font-mono font-bold rounded-xl border transition-all flex items-center gap-2 ${agendaActiva === name ? 'bg-indigo-600 text-white border-indigo-500 shadow-md' : theme.pillBg
                          }`}
                      >
                        <span>📁 {name}</span>
                        {urgentes > 0 && <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* LISTA DE MISIONES DE LA CARPETA */}
              <div className="pt-3 space-y-2.5">
                <div className="flex justify-between items-center px-0.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 font-mono">Misiones en [{agendaActiva}]</h3>
                  <span className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded border ${theme.badgeBg}`}>{tareasDeAgendaActiva.length} items</span>
                </div>

                {tareasDeAgendaActiva.length === 0 ? (
                  <div className="text-center py-20 border border-dashed border-zinc-800 rounded-2xl text-zinc-500 font-mono text-xs">
                    [SISTEMA EN ESPERA] INYECTA UNA MISIÓN EN LA CONSOLA PARA ENZENDER EL CLÚSTER.
                  </div>
                ) : (
                  tareasDeAgendaActiva.map((tarea) => (
                    <div key={tarea.id} className={`p-4 rounded-2xl border ${theme.cardBg} flex items-center justify-between transition-all ${tarea.is_critical && tarea.status !== 'completado' ? 'border-l-2 border-l-red-500' : ''}`}>
                      <div className="flex items-center space-x-4 min-w-0 flex-1">
                        <button type="button" onClick={(e) => toggleCompletar(tarea.id, tarea.status, e)} className={`p-2 rounded-xl border transition-all shrink-0 ${tarea.status === 'completado' ? 'bg-indigo-600 text-white border-indigo-500 shadow-inner' : theme.taskIconBg}`}>
                          <Clock className="w-4 h-4" />
                        </button>
                        <div className="min-w-0 flex-1">
                          <h4 className={`text-sm font-bold tracking-tight truncate ${tarea.status === 'completado' ? 'line-through text-zinc-600' : theme.textMain}`}>{tarea.title}</h4>
                          <div className="flex items-center gap-1 mt-0.5">
                            <span className="text-[10px] text-zinc-500">🕒</span>
                            <input 
                              type="time" 
                              defaultValue={tarea.time}
                              onBlur={(e) => {
                                if (e.target.value !== tarea.time) handleActualizarHora(tarea.id, e.target.value);
                              }}
                              className={`bg-transparent border-none text-[10px] font-mono focus:outline-none focus:ring-0 p-0 cursor-pointer hover:text-indigo-400 transition-colors ${visualMode === 'dark' ? 'text-zinc-500' : 'text-stone-600'}`} 
                            />
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3 shrink-0 ml-4">
                        {tarea.is_critical && tarea.status !== 'completado' && <span className="text-[8px] bg-red-950 border border-red-800 text-red-400 font-black px-2 py-0.5 rounded animate-pulse">URGENTE</span>}
                        <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded border uppercase ${theme.taskPillBg}`}>{tarea.type}</span>
                        <button type="button" onClick={(e) => toggleCompletar(tarea.id, tarea.status, e)} title="Marcar como hecha" className={`p-1.5 rounded-lg transition-colors border ${visualMode === 'dark' ? 'text-zinc-600 hover:text-emerald-400 border-transparent hover:bg-zinc-800/50' : 'text-emerald-600 bg-emerald-100 border-2 border-zinc-900 hover:bg-emerald-200'}`}><CheckCircle2 className="w-4 h-4" /></button>
                        <button type="button" onClick={(e) => handleEliminarTarea(tarea.id, e)} title="Borrar misión" className={`p-1.5 rounded-lg transition-colors border ${visualMode === 'dark' ? 'text-zinc-600 hover:text-red-400 border-transparent hover:bg-zinc-800/50' : 'text-red-600 bg-red-100 border-2 border-zinc-900 hover:bg-red-200'}`}><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* 🛡️ CORREGIDO: INPUT CON TEXTO CLARO E INVISIBLE SÓLO EN VARIABLES RESTRITAS */}
            <div className="mt-4 pt-4 border-t border-zinc-800/60">
              <form onSubmit={handleProcesarComando} className="relative flex items-center gap-2">
                {/* Botón de voz integrado */}
                <button
                  type="button"
                  onClick={toggleVoz}
                  className={`p-3 rounded-xl transition-all shrink-0 ${escribiendoVoz ? 'bg-red-600 animate-pulse' : 'bg-zinc-800 hover:bg-zinc-700'}`}
                >
                  <Mic className="w-4 h-4 text-white" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsManualUrgent(!isManualUrgent)}
                  className={`p-3 rounded-xl transition-all shrink-0 border font-bold text-xs uppercase flex items-center gap-1 font-mono ${isManualUrgent ? 'bg-red-600 text-white border-red-500 shadow-md shadow-red-500/20' : theme.consoleBtnBg}`}
                  title="Marcar como Urgente"
                >
                  🔥 Urgente
                </button>
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={comando}
                    onChange={(e) => setComando(e.target.value)}
                    placeholder={`Mandar comando a [${agendaActiva}]...`}
                    className={`w-full pl-4 pr-12 py-3.5 rounded-2xl border text-xs font-mono shadow-inner focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all ${theme.inputBg}`}
                  />
                  <button type="submit" className="absolute right-2 top-2 p-1.5 bg-zinc-800 border border-zinc-700 text-zinc-100 rounded-xl hover:bg-zinc-700 transition-all">
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </form>
              <div className="mt-2.5 flex items-center space-x-2 text-[10px] font-mono font-bold text-zinc-500">
                <Sparkles className={`w-3.5 h-3.5 ${statusIA === 'processing' ? 'animate-spin text-indigo-400' : statusIA === 'success' ? 'text-emerald-400' : 'text-zinc-500'}`} />
                <span>{logIA}</span>
              </div>
            </div>
          </div>

          {/* RENDIMIENTO EXPRÉS LATERAL */}
          <div className={`w-80 ${theme.panelRightBg} border-l p-6 flex flex-col space-y-6 bg-opacity-40 backdrop-blur-sm font-mono overflow-y-auto transition-all duration-300`}>
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5"><Activity className="w-4 h-4 text-indigo-400" /> Rendimiento Exprés</h3>

            <div className={`p-4 rounded-2xl border space-y-2 ${theme.statsCardBg}`}>
              <div className="flex justify-between text-[11px] font-bold">
                <span className="text-zinc-500 uppercase">Eficiencia Total Global</span>
                <span className={theme.textMain}>{eficienciaGlobal}%</span>
              </div>
              <div className={`w-full h-2 rounded-full overflow-hidden border ${theme.progressBarBg}`}>
                <div className="bg-gradient-to-r from-indigo-500 to-emerald-500 h-full transition-all duration-500" style={{ width: `${eficienciaGlobal}%` }} />
              </div>
            </div>



            {/* 🔴 MONITOR DE ESTADO SOLICITADO: DUAL COUNTER (TOTAL VS URGENTE) */}
            <div className={`p-4 rounded-2xl border space-y-3.5 ${theme.statsCardBg}`}>
              <span className="text-[10px] text-zinc-500 font-bold uppercase block tracking-wider">Estatus por Carpetas</span>

              {agendas.map(name => {
                const totalCarpeta = tareas.filter(t => (t.agenda_name || 'Mi Agenda') === name).length;
                const urgentesCarpeta = tareas.filter(t => (t.agenda_name || 'Mi Agenda') === name && t.is_critical && t.status !== 'completado').length;

                return (
                  <div key={name} className="flex items-center justify-between text-xs border-b border-zinc-800/20 pb-2.5 last:border-none last:pb-0">
                    <span className="text-zinc-400 truncate font-semibold">📁 {name}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${theme.badgeBg}`}>
                        {totalCarpeta}
                      </span>
                      {urgentesCarpeta > 0 && (
                        <span className="text-[10px] font-black bg-red-950 border border-red-800/60 text-red-400 px-2 py-0.5 rounded shadow-sm animate-pulse">
                          {urgentesCarpeta} 🔥
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ESCÁNER DE HUECOS LIBRES DINÁMICO */}
            <div className={`flex rounded-xl overflow-hidden shadow-sm border ${visualMode === 'dark' ? 'border-emerald-900/50' : 'border-emerald-300'} font-sans`}>
              <div className="w-1.5 bg-emerald-500 shrink-0"></div>
              <div className={`flex-1 p-3.5 ${visualMode === 'dark' ? 'bg-emerald-950/10' : 'bg-emerald-50'}`}>
                <h4 className={`text-xs font-bold mb-1.5 flex items-center gap-1.5 ${visualMode === 'dark' ? 'text-emerald-400' : 'text-emerald-700'}`}>
                  <Sparkles className="w-3.5 h-3.5" /> Escáner de Huecos Libres
                </h4>
                <p className={`text-[10px] font-mono leading-relaxed ${visualMode === 'dark' ? 'text-zinc-400' : 'text-emerald-800/80'}`}>
                  {obtenerHuecoLibre()}
                </p>
              </div>
            </div>

          </div>
        </div>

      </div>

      {/* MODAL DE CONFIGURACIÓN */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className={`w-full max-w-sm rounded-3xl border p-6 space-y-6 ${theme.cardBg} shadow-2xl`}>
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold font-mono uppercase tracking-wider text-zinc-100 flex items-center gap-2">
                <Settings className="w-4 h-4 text-indigo-400" /> Configurar Alarma
              </h3>
              <button onClick={() => setShowSettingsModal(false)} className="text-zinc-500 hover:text-zinc-300">
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div className="space-y-3">
              <label className="text-xs font-bold text-zinc-400 font-mono block">Minutos de anticipación:</label>
              <input 
                type="number" 
                min="1"
                max="120"
                value={alertOffsetMinutes} 
                onChange={(e) => setAlertOffsetMinutes(parseInt(e.target.value) || 0)} 
                className="w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-3 text-sm text-zinc-100 focus:outline-none focus:border-indigo-500 font-mono"
              />
              <p className="text-[10px] text-zinc-500 font-mono leading-relaxed mt-2">
                La voz invasiva y el tono de alarma de tu computadora se dispararán exactamente <b>{alertOffsetMinutes} minutos antes</b> de la hora límite que le asignes a la tarea crítica.
              </p>
            </div>

            <button 
              onClick={() => setShowSettingsModal(false)}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl font-mono text-xs transition-all"
            >
              Guardar
            </button>
          </div>
        </div>
      )}

    </div>
  );
}