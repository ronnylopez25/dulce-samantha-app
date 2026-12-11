import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import confetti from 'canvas-confetti';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  Cliente,
  ConfiguracionTasas,
  Encargo,
  EncargoItem,
  EstadoEncargo,
  Gasto,
  Ingrediente,
  PagoEncargo,
  Receta,
  RecetaIngrediente,
  Videotutorial,
} from '../types';
import { calcularResumenEncargo } from '../utils/calculations';
import { consultarTasasVenezuela } from '../utils/rates';
import { speakFemaleSpanish, stopSpeech } from '../utils/speech';
import { musicPlayer } from '../utils/musicPlayer';
import { BASE_INGREDIENTES } from '../data/baseIngredients';
import {
  DEMO_CLIENTES,
  DEMO_ENCARGOS,
  DEMO_GASTOS,
  DEMO_INGREDIENTES,
  DEMO_RECETAS,
  DEMO_TASAS,
  DEMO_VIDEOTUTORIALES,
} from '../data/demoData';

const STORAGE_TEXTO_GRANDE = 'ds_texto_grande';
const STORAGE_DEMO_KEY = 'ds_demo_data_v1';
const STORAGE_TOUR_NO_AUTO = 'ds_tour_no_auto';
const STORAGE_VOZ_ACTIVA = 'ds_voz_activa';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AppContextValue {
  // Auth & Conexión
  isSupabaseConfigured: boolean;
  session: Session | null;
  user: User | null;
  authLoading: boolean;
  demoMode: boolean;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;

  // Datos
  loadingData: boolean;
  tasas: ConfiguracionTasas;
  loadingTasas: boolean;
  clientes: Cliente[];
  ingredientes: Ingrediente[];
  recetas: Receta[];
  encargos: Encargo[];
  gastos: Gasto[];
  videotutoriales: Videotutorial[];
  reloadAllData: () => Promise<void>;

  // Mutaciones Tasas
  updateTasas: (partial: Partial<ConfiguracionTasas>) => Promise<void>;
  refreshTasasFromAPI: () => Promise<void>;

  // Mutaciones Clientes
  saveCliente: (cliente: Omit<Cliente, 'id' | 'creado_en'> & { id?: string }) => Promise<Cliente>;
  deleteCliente: (id: string) => Promise<void>;

  // Mutaciones Ingredientes
  saveIngrediente: (ing: Omit<Ingrediente, 'id'> & { id?: string }) => Promise<Ingrediente>;
  deleteIngrediente: (id: string) => Promise<void>;

  // Mutaciones Recetas
  saveReceta: (
    receta: Omit<Receta, 'id' | 'ingredientes'> & { id?: string },
    items: RecetaIngrediente[]
  ) => Promise<Receta>;
  deleteReceta: (id: string) => Promise<void>;

  // Mutaciones Encargos
  saveEncargo: (
    encargo: Omit<Encargo, 'id' | 'numero_encargo' | 'items' | 'pagos' | 'creado_en'> & {
      id?: string;
    },
    items: EncargoItem[],
    abonoInicial?: Omit<PagoEncargo, 'id' | 'encargo_id'>
  ) => Promise<Encargo>;
  updateEstadoEncargo: (id: string, estado: EstadoEncargo) => Promise<void>;
  deleteEncargo: (id: string) => Promise<void>;
  addPagoEncargo: (
    encargoId: string,
    pago: Omit<PagoEncargo, 'id' | 'encargo_id'>
  ) => Promise<void>;
  deletePagoEncargo: (encargoId: string, pagoId: string) => Promise<void>;
  uploadFotoReferencia: (file: File) => Promise<string>;

  // Mutaciones Gastos
  saveGasto: (gasto: Omit<Gasto, 'id'> & { id?: string }) => Promise<Gasto>;
  deleteGasto: (id: string) => Promise<void>;

  // Mutaciones Videotutoriales
  saveVideotutorial: (video: Omit<Videotutorial, 'id'> & { id?: string }) => Promise<void>;
  deleteVideotutorial: (id: string) => Promise<void>;

  // UI, Accesibilidad, Voz, Música y Estrellas
  textoGrande: boolean;
  toggleTextoGrande: () => void;
  vozActiva: boolean;
  toggleVozActiva: () => void;
  speakWelcome: (force?: boolean, onFinish?: () => void) => void;
  musicaActiva: boolean;
  musicaSonando: boolean;
  toggleMusicaActiva: () => void;
  startMusic: () => void;
  ensureMusicPlaying: () => void;
  starRainActive: boolean;
  triggerStarRain: () => void;
  robotTourActive: boolean;
  startRobotTour: () => void;
  stopRobotTour: () => void;
  clearDemoData: () => void;
  loadSampleDemoData: () => void;
  seedBaseIngredientes: () => Promise<void>;
  showTour: boolean;
  setShowTour: (open: boolean) => void;
  tourNoAuto: boolean;
  setTourNoAuto: (noAuto: boolean) => void;
  finishTour: () => void;
  toast: ToastMessage | null;
  showToast: (text: string, type?: ToastMessage['type']) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function lanzarCelebracion() {
  try {
    confetti({
      particleCount: 75,
      spread: 70,
      origin: { y: 0.65 },
      colors: ['#D81B60', '#F48FB1', '#F8BBD0', '#10B981', '#F59E0B'],
    });
  } catch {
    // Ignorar si falla en entorno sin canvas
  }
}

function genLocalId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [demoMode, setDemoMode] = useState<boolean>(false);

  const [loadingData, setLoadingData] = useState<boolean>(false);
  const [loadingTasas, setLoadingTasas] = useState<boolean>(false);

  const [tasas, setTasas] = useState<ConfiguracionTasas>(DEMO_TASAS);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [ingredientes, setIngredientes] = useState<Ingrediente[]>([]);
  const [recetas, setRecetas] = useState<Receta[]>([]);
  const [encargos, setEncargos] = useState<Encargo[]>([]);
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [videotutoriales, setVideotutoriales] = useState<Videotutorial[]>([]);

  const [textoGrande, setTextoGrande] = useState<boolean>(() => {
    return localStorage.getItem(STORAGE_TEXTO_GRANDE) === 'true';
  });

  const [vozActiva, setVozActiva] = useState<boolean>(() => {
    const saved = localStorage.getItem(STORAGE_VOZ_ACTIVA);
    return saved === null ? true : saved === 'true';
  });

  const [musicaActiva, setMusicaActiva] = useState<boolean>(() => musicPlayer.getState().enabled);
  const [musicaSonando, setMusicaSonando] = useState<boolean>(
    () => musicPlayer.getState().isPlaying
  );

  const [starRainActive, setStarRainActive] = useState<boolean>(false);
  const [robotTourActive, setRobotTourActive] = useState<boolean>(false);
  const simulationModeRef = React.useRef<boolean>(false);
  const realSnapshotRef = React.useRef<{
    tasas: ConfiguracionTasas;
    clientes: Cliente[];
    ingredientes: Ingrediente[];
    recetas: Receta[];
    encargos: Encargo[];
    gastos: Gasto[];
    videotutoriales: Videotutorial[];
  } | null>(null);
  const welcomeSpokenRef = React.useRef<boolean>(false);
  const starTimerRef = React.useRef<number | null>(null);

  const [tourNoAuto, setTourNoAutoState] = useState<boolean>(() => {
    return localStorage.getItem(STORAGE_TOUR_NO_AUTO) === 'true';
  });
  const [showTour, setShowTour] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, type: ToastMessage['type'] = 'success') => {
    const id = Date.now();
    setToast({ id, type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3800);
  }, []);

  // Aplicar clase de Texto Grande al <html>
  useEffect(() => {
    const root = document.documentElement;
    if (textoGrande) {
      root.classList.add('texto-grande');
    } else {
      root.classList.remove('texto-grande');
    }
    localStorage.setItem(STORAGE_TEXTO_GRANDE, String(textoGrande));
  }, [textoGrande]);

  const toggleTextoGrande = useCallback(() => {
    setTextoGrande((prev) => {
      const next = !prev;
      showToast(
        next ? 'Modo Texto Grande activado 🔍' : 'Tamaño de texto normal restaurado',
        'info'
      );
      return next;
    });
  }, [showToast]);

  const triggerStarRain = useCallback(() => {
    if (starTimerRef.current) {
      window.clearTimeout(starTimerRef.current);
    }
    setStarRainActive(true);
    starTimerRef.current = window.setTimeout(() => {
      setStarRainActive(false);
    }, 5200);
  }, []);

  const startMusic = useCallback(() => {
    musicPlayer.startMusic();
  }, []);

  const ensureMusicPlaying = useCallback(() => {
    musicPlayer.ensurePlaying();
  }, []);

  const speakWelcome = useCallback(
    (force = false, onFinish?: () => void) => {
      if (!force && !vozActiva) {
        onFinish?.();
        return;
      }
      speakFemaleSpanish(
        '¡Hola Elvia! Qué alegría verte por aquí. Bienvenida a Dulce Samantha, tu rincón dulce para organizar tus encargos y ganancias.',
        {
          rate: 0.97,
          pitch: 1.15,
          onEnd: onFinish,
        }
      );
    },
    [vozActiva]
  );

  const toggleVozActiva = useCallback(() => {
    setVozActiva((prev) => {
      const next = !prev;
      localStorage.setItem(STORAGE_VOZ_ACTIVA, String(next));
      if (!next) {
        stopSpeech();
      }
      showToast(
        next ? 'Locutora de bienvenida activada 🔊' : 'Voz de bienvenida silenciada 🔇',
        'info'
      );
      return next;
    });
  }, [showToast]);

  // Suscribirse al singleton de música de fondo e intentar reproducir al montar
  useEffect(() => {
    const unsubscribe = musicPlayer.subscribe((state) => {
      setMusicaActiva(state.enabled);
      setMusicaSonando(state.isPlaying);
    });
    musicPlayer.ensurePlaying();
    return unsubscribe;
  }, []);

  const toggleMusicaActiva = useCallback(() => {
    const next = musicPlayer.toggle();
    showToast(
      next ? 'Música de fondo encendida 🎵' : 'Música de fondo apagada',
      'info'
    );
  }, [showToast]);

  // Persistencia local para Modo Demo (bloqueada durante simulación del Robot)
  const persistDemoState = useCallback(
    (patch: {
      tasas?: ConfiguracionTasas;
      clientes?: Cliente[];
      ingredientes?: Ingrediente[];
      recetas?: Receta[];
      encargos?: Encargo[];
      gastos?: Gasto[];
      videotutoriales?: Videotutorial[];
    }) => {
      if (simulationModeRef.current) return;
      try {
        const currentRaw = localStorage.getItem(STORAGE_DEMO_KEY);
        const current = currentRaw ? JSON.parse(currentRaw) : {};
        localStorage.setItem(STORAGE_DEMO_KEY, JSON.stringify({ ...current, ...patch }));
      } catch {
        // Ignorar errores de cuota
      }
    },
    []
  );

  // Iniciar / Detener Guía Automática con Robot en sandbox 100% seguro en memoria
  const startRobotTour = useCallback(() => {
    if (simulationModeRef.current) return;
    stopSpeech();
    setShowTour(false);

    // Guardar copia intacta de los datos reales de Elvia
    realSnapshotRef.current = {
      tasas,
      clientes,
      ingredientes,
      recetas,
      encargos,
      gastos,
      videotutoriales,
    };
    simulationModeRef.current = true;

    // Preparar sandbox temporal limpio con ingredientes base y 1 receta de ejemplo (Torta con Quesito)
    const sandboxIngs: Ingrediente[] = BASE_INGREDIENTES.map((ing, idx) => ({
      ...ing,
      id: `sim-ing-${idx + 1}`,
    }));
    const findId = (needle: string) =>
      sandboxIngs.find((i) => i.nombre.toLowerCase().includes(needle))?.id || sandboxIngs[0].id;

    const sandboxReceta: Receta = {
      id: 'sim-rec-quesito',
      nombre: 'Torta con Quesito (1 kg)',
      descripcion: 'Especialidad de Dulce Samantha con cubierta cremosa de quesito.',
      porciones: '12-15 porciones',
      tipo_costo_indirecto: 'porcentaje',
      costo_indirecto_valor: 20,
      costo_empaque_usd: 1.85,
      margen_ganancia_pct: 80,
      precio_venta_manual_usd: 22,
      usar_precio_manual: true,
      activa: true,
      ingredientes: [
        { ingrediente_id: findId('harina de trigo leudante'), cantidad: 500 },
        { ingrediente_id: findId('azúcar refinada'), cantidad: 400 },
        { ingrediente_id: findId('huevos'), cantidad: 6 },
        { ingrediente_id: findId('mantequilla'), cantidad: 250 },
        { ingrediente_id: findId('leche líquida'), cantidad: 250 },
        { ingrediente_id: findId('queso blanco'), cantidad: 350 },
        { ingrediente_id: findId('leche condensada'), cantidad: 200 },
      ],
    };

    setIngredientes(sandboxIngs);
    setRecetas([sandboxReceta]);
    setClientes([]);
    setEncargos([]);
    setGastos([]);
    setRobotTourActive(true);
  }, [tasas, clientes, ingredientes, recetas, encargos, gastos, videotutoriales]);

  const stopRobotTour = useCallback(() => {
    stopSpeech();
    setRobotTourActive(false);
    if (simulationModeRef.current && realSnapshotRef.current) {
      const snap = realSnapshotRef.current;
      setTasas(snap.tasas);
      setClientes(snap.clientes);
      setIngredientes(snap.ingredientes);
      setRecetas(snap.recetas);
      setEncargos(snap.encargos);
      setGastos(snap.gastos);
      setVideotutoriales(snap.videotutoriales);
      realSnapshotRef.current = null;
    }
    simulationModeRef.current = false;
  }, []);

  const seedBaseIngredientes = useCallback(async () => {
    const baseList: Ingrediente[] = BASE_INGREDIENTES.map((ing, idx) => ({
      ...ing,
      id: `base-ing-${idx + 1}`,
    }));

    if (demoMode) {
      const existingNames = new Set(ingredientes.map((i) => i.nombre.toLowerCase()));
      const merged = [
        ...ingredientes,
        ...baseList.filter((b) => !existingNames.has(b.nombre.toLowerCase())),
      ].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      setIngredientes(merged);
      persistDemoState({ ingredientes: merged });
      showToast('Lista base de ingredientes cargada ✨');
      return;
    }

    if (!supabase) return;
    const existingNames = new Set(ingredientes.map((i) => i.nombre.toLowerCase()));
    const toInsert = BASE_INGREDIENTES.filter(
      (b) => !existingNames.has(b.nombre.toLowerCase())
    );
    if (toInsert.length === 0) {
      showToast('Ya tienes todos los ingredientes base cargados ✨', 'info');
      return;
    }
    const { data, error } = await supabase
      .from('ingredientes')
      .insert(toInsert)
      .select();
    if (error) {
      showToast('No se pudieron cargar los ingredientes base.', 'error');
      return;
    }
    const inserted = ((data as Ingrediente[]) || []).map((i) => ({
      ...i,
      presentacion_cantidad: Number(i.presentacion_cantidad),
      precio_usd: Number(i.precio_usd),
      precio_original: Number(i.precio_original),
      tasa_cambio: Number(i.tasa_cambio),
    }));
    setIngredientes((prev) =>
      [...prev, ...inserted].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    );
    showToast('Lista base de ingredientes cargada en tu nube ✨');
  }, [demoMode, ingredientes, persistDemoState, showToast]);

  const clearDemoData = useCallback(() => {
    const baseIngs: Ingrediente[] = BASE_INGREDIENTES.map((ing, idx) => ({
      ...ing,
      id: `base-ing-${idx + 1}`,
    }));
    localStorage.removeItem('ds_compras_check');
    localStorage.setItem(
      STORAGE_DEMO_KEY,
      JSON.stringify({
        tasas: DEMO_TASAS,
        clientes: [],
        ingredientes: baseIngs,
        recetas: [],
        encargos: [],
        gastos: [],
        videotutoriales: [],
      })
    );
    setTasas(DEMO_TASAS);
    setClientes([]);
    setIngredientes(baseIngs);
    setRecetas([]);
    setEncargos([]);
    setGastos([]);
    setVideotutoriales([]);
    showToast('Datos limpiados · Se conservaron tus 20 ingredientes base ✨', 'info');
  }, [showToast]);

  const loadSampleDemoData = useCallback(() => {
    const payload = {
      tasas: DEMO_TASAS,
      clientes: DEMO_CLIENTES,
      ingredientes: DEMO_INGREDIENTES,
      recetas: DEMO_RECETAS,
      encargos: DEMO_ENCARGOS,
      gastos: DEMO_GASTOS,
      videotutoriales: DEMO_VIDEOTUTORIALES,
    };
    localStorage.setItem(STORAGE_DEMO_KEY, JSON.stringify(payload));
    setTasas(DEMO_TASAS);
    setClientes(DEMO_CLIENTES);
    setIngredientes(DEMO_INGREDIENTES);
    setRecetas(DEMO_RECETAS);
    setEncargos(DEMO_ENCARGOS);
    setGastos(DEMO_GASTOS);
    setVideotutoriales(DEMO_VIDEOTUTORIALES);
    showToast('Datos de ejemplo cargados para explorar ✨');
  }, [showToast]);

  const setTourNoAuto = useCallback((noAuto: boolean) => {
    setTourNoAutoState(noAuto);
    if (noAuto) {
      localStorage.setItem(STORAGE_TOUR_NO_AUTO, 'true');
    } else {
      localStorage.removeItem(STORAGE_TOUR_NO_AUTO);
    }
  }, []);

  const finishTour = useCallback(() => {
    setShowTour(false);
  }, []);

  // Escuchar sesión de Supabase Auth
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  // Cargar datos desde Supabase o Demo
  const reloadAllData = useCallback(async () => {
    if (demoMode) {
      const initialIngs: Ingrediente[] = BASE_INGREDIENTES.map((ing, idx) => ({
        ...ing,
        id: `base-ing-${idx + 1}`,
      }));
      try {
        const saved = localStorage.getItem(STORAGE_DEMO_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          const loadedIngs =
            Array.isArray(parsed.ingredientes) && parsed.ingredientes.length > 0
              ? parsed.ingredientes
              : initialIngs;
          setTasas(parsed.tasas ?? DEMO_TASAS);
          setClientes(parsed.clientes ?? []);
          setIngredientes(loadedIngs);
          setRecetas(parsed.recetas ?? []);
          setEncargos(parsed.encargos ?? []);
          setGastos(parsed.gastos ?? []);
          setVideotutoriales(parsed.videotutoriales ?? []);
          if (!Array.isArray(parsed.ingredientes) || parsed.ingredientes.length === 0) {
            persistDemoState({ ingredientes: loadedIngs });
          }
          return;
        }
      } catch {
        // fallback a inicio limpio
      }
      // Inicio sin clientes ni pedidos falsos, pero con lista fija de 20 ingredientes base
      setTasas(DEMO_TASAS);
      setClientes([]);
      setIngredientes(initialIngs);
      setRecetas([]);
      setEncargos([]);
      setGastos([]);
      setVideotutoriales([]);
      persistDemoState({
        tasas: DEMO_TASAS,
        clientes: [],
        ingredientes: initialIngs,
        recetas: [],
        encargos: [],
        gastos: [],
        videotutoriales: [],
      });
      return;
    }

    if (!supabase || !session) return;

    setLoadingData(true);
    try {
      const [
        tasasRes,
        clientesRes,
        ingredientesRes,
        recetasRes,
        encargosRes,
        gastosRes,
        videosRes,
      ] = await Promise.all([
        supabase.from('configuracion_tasas').select('*').eq('id', 1).maybeSingle(),
        supabase.from('clientes').select('*').order('nombre', { ascending: true }),
        supabase.from('ingredientes').select('*').order('nombre', { ascending: true }),
        supabase
          .from('recetas')
          .select('*, receta_ingredientes(*)')
          .order('nombre', { ascending: true }),
        supabase
          .from('encargos')
          .select('*, encargo_items(*), pagos_encargo(*)')
          .order('fecha_entrega', { ascending: true }),
        supabase.from('gastos').select('*').order('fecha', { ascending: false }),
        supabase.from('videotutoriales').select('*').order('orden', { ascending: true }),
      ]);

      if (tasasRes.data) {
        setTasas({
          ...tasasRes.data,
          tasa_bcv_usd: Number(tasasRes.data.tasa_bcv_usd),
          tasa_bcv_eur: Number(tasasRes.data.tasa_bcv_eur),
          tasa_referencia: Number(tasasRes.data.tasa_referencia),
        });
      }

      setClientes((clientesRes.data as Cliente[]) || []);

      let loadedIngs = ((ingredientesRes.data as Ingrediente[]) || []).map((i) => ({
        ...i,
        presentacion_cantidad: Number(i.presentacion_cantidad),
        precio_usd: Number(i.precio_usd),
        precio_original: Number(i.precio_original),
        tasa_cambio: Number(i.tasa_cambio),
      }));

      // Si es la primera vez con la BD limpia, precargar la lista fija de ingredientes base
      if (loadedIngs.length === 0 && !localStorage.getItem('ds_base_ing_seeded')) {
        localStorage.setItem('ds_base_ing_seeded', 'true');
        const { data: seeded } = await supabase
          .from('ingredientes')
          .insert(BASE_INGREDIENTES)
          .select();
        if (seeded && Array.isArray(seeded)) {
          loadedIngs = (seeded as Ingrediente[]).map((i) => ({
            ...i,
            presentacion_cantidad: Number(i.presentacion_cantidad),
            precio_usd: Number(i.precio_usd),
            precio_original: Number(i.precio_original),
            tasa_cambio: Number(i.tasa_cambio),
          }));
        }
      }

      setIngredientes(loadedIngs);

      setRecetas(
        ((recetasRes.data as Array<Receta & { receta_ingredientes?: RecetaIngrediente[] }>) ||
          []
        ).map((r) => ({
          id: r.id,
          nombre: r.nombre,
          descripcion: r.descripcion || '',
          porciones: r.porciones || '1 torta',
          tipo_costo_indirecto: r.tipo_costo_indirecto,
          costo_indirecto_valor: Number(r.costo_indirecto_valor),
          costo_empaque_usd: Number(r.costo_empaque_usd),
          margen_ganancia_pct: Number(r.margen_ganancia_pct),
          precio_venta_manual_usd:
            r.precio_venta_manual_usd != null ? Number(r.precio_venta_manual_usd) : null,
          usar_precio_manual: Boolean(r.usar_precio_manual),
          activa: r.activa !== false,
          creado_en: r.creado_en,
          actualizado_en: r.actualizado_en,
          ingredientes: (r.receta_ingredientes || []).map((ri) => ({
            id: ri.id,
            receta_id: ri.receta_id,
            ingrediente_id: ri.ingrediente_id,
            cantidad: Number(ri.cantidad),
          })),
        }))
      );

      setEncargos(
        ((
          encargosRes.data as Array<
            Encargo & { encargo_items?: EncargoItem[]; pagos_encargo?: PagoEncargo[] }
          >
        ) || []
        ).map((e) => ({
          id: e.id,
          numero_encargo: Number(e.numero_encargo),
          cliente_id: e.cliente_id,
          fecha_entrega: e.fecha_entrega,
          hora_entrega: e.hora_entrega || '14:00',
          estado: e.estado,
          detalles: e.detalles || '',
          foto_referencia_url: e.foto_referencia_url || '',
          total_usd: Number(e.total_usd),
          total_original: Number(e.total_original),
          moneda_original: e.moneda_original,
          tasa_cambio: Number(e.tasa_cambio),
          tipo_tasa: e.tipo_tasa || 'bcv_usd',
          costo_estimado_usd: Number(e.costo_estimado_usd),
          creado_en: e.creado_en,
          actualizado_en: e.actualizado_en,
          items: (e.encargo_items || []).map((it) => ({
            ...it,
            cantidad: Number(it.cantidad),
            escala: Number(it.escala || 1),
            precio_unitario_usd: Number(it.precio_unitario_usd),
            costo_unitario_usd: Number(it.costo_unitario_usd),
          })),
          pagos: (e.pagos_encargo || []).map((p) => ({
            ...p,
            monto_usd: Number(p.monto_usd),
            monto_original: Number(p.monto_original),
            tasa_cambio: Number(p.tasa_cambio),
          })),
        }))
      );

      setGastos(
        ((gastosRes.data as Gasto[]) || []).map((g) => ({
          ...g,
          monto_usd: Number(g.monto_usd),
          monto_original: Number(g.monto_original),
          tasa_cambio: Number(g.tasa_cambio),
        }))
      );

      setVideotutoriales((videosRes.data as Videotutorial[]) || []);
    } catch (err) {
      console.error('Error cargando datos:', err);
      showToast('No se pudieron cargar todos los datos de Supabase.', 'error');
    } finally {
      setLoadingData(false);
    }
  }, [demoMode, session, showToast]);

  useEffect(() => {
    if (session || demoMode) {
      reloadAllData();

      if (!welcomeSpokenRef.current) {
        welcomeSpokenRef.current = true;

        // Mostrar Tour de Bienvenida (Paso 1 al 4) automáticamente en cada entrada/sesión,
        // salvo que Elvia haya marcado "No volver a mostrar automáticamente al entrar"
        if (localStorage.getItem(STORAGE_TOUR_NO_AUTO) !== 'true') {
          setShowTour(true);
        }

        // Lluvia de estrellas durante 5 segundos al entrar
        triggerStarRain();

        // Asegurar música si está activa y saludo de locutora
        musicPlayer.ensurePlaying();
        speakWelcome(false, () => {
          musicPlayer.ensurePlaying();
        });
      }
    } else {
      welcomeSpokenRef.current = false;
    }
  }, [session, demoMode, reloadAllData, speakWelcome, triggerStarRain]);

  // Auth handlers
  const signIn = async (email: string, password: string) => {
    musicPlayer.startMusic();
    if (!supabase) throw new Error('Supabase no está configurado.');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    showToast('¡Bienvenida a Dulce Samantha! 🎂');
  };

  const signOut = async () => {
    if (demoMode) {
      setDemoMode(false);
      return;
    }
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
  };

  const enterDemoMode = () => {
    musicPlayer.startMusic();
    setDemoMode(true);
    showToast('Entraste en Modo Vista Previa Local ✨', 'info');
  };

  const exitDemoMode = () => {
    setDemoMode(false);
  };

  // Tasas
  const updateTasas = async (partial: Partial<ConfiguracionTasas>) => {
    const next: ConfiguracionTasas = {
      ...tasas,
      ...partial,
      actualizado_en: partial.actualizado_en ?? new Date().toISOString(),
    };
    setTasas(next);

    if (demoMode || simulationModeRef.current) {
      persistDemoState({ tasas: next });
      return;
    }
    if (!supabase) return;

    const { error } = await supabase.from('configuracion_tasas').upsert({
      id: 1,
      tasa_bcv_usd: next.tasa_bcv_usd,
      tasa_bcv_eur: next.tasa_bcv_eur,
      tasa_referencia: next.tasa_referencia,
      tasa_activa: next.tasa_activa,
      actualizado_en: next.actualizado_en,
      fuente: next.fuente,
    });
    if (error) {
      showToast('Error guardando tasas en la nube.', 'error');
      throw error;
    }
  };

  const refreshTasasFromAPI = async () => {
    setLoadingTasas(true);
    try {
      const res = await consultarTasasVenezuela();
      await updateTasas({
        tasa_bcv_usd: res.tasa_bcv_usd,
        tasa_bcv_eur: res.tasa_bcv_eur,
        tasa_referencia: res.tasa_referencia ?? tasas.tasa_referencia,
        fuente: res.fuente,
        actualizado_en: res.actualizado_en,
      });
      showToast(`Tasas actualizadas: BCV $${res.tasa_bcv_usd.toFixed(2)} · €${res.tasa_bcv_eur.toFixed(2)}`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'No se pudieron consultar las tasas hoy.',
        'error'
      );
    } finally {
      setLoadingTasas(false);
    }
  };

  // Clientes
  const saveCliente = async (
    clienteData: Omit<Cliente, 'id' | 'creado_en'> & { id?: string }
  ): Promise<Cliente> => {
    if (demoMode || simulationModeRef.current) {
      if (clienteData.id) {
        const updated = clientes.map((c) =>
          c.id === clienteData.id ? { ...c, ...clienteData } : c
        );
        const found = updated.find((c) => c.id === clienteData.id)!;
        setClientes(updated);
        persistDemoState({ clientes: updated });
        showToast('Cliente actualizado');
        return found;
      }
      const created: Cliente = {
        ...clienteData,
        id: genLocalId('cli'),
        creado_en: new Date().toISOString(),
      };
      const next = [...clientes, created].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      setClientes(next);
      persistDemoState({ clientes: next });
      showToast('Cliente registrado 💗');
      return created;
    }

    if (!supabase) throw new Error('Supabase no configurado');
    if (clienteData.id) {
      const { data, error } = await supabase
        .from('clientes')
        .update({
          nombre: clienteData.nombre,
          telefono: clienteData.telefono,
          direccion: clienteData.direccion,
          notas: clienteData.notas,
        })
        .eq('id', clienteData.id)
        .select()
        .single();
      if (error) throw error;
      const saved = data as Cliente;
      setClientes((prev) =>
        prev
          .map((c) => (c.id === saved.id ? saved : c))
          .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      );
      showToast('Cliente actualizado');
      return saved;
    } else {
      const { data, error } = await supabase
        .from('clientes')
        .insert({
          nombre: clienteData.nombre,
          telefono: clienteData.telefono,
          direccion: clienteData.direccion,
          notas: clienteData.notas,
        })
        .select()
        .single();
      if (error) throw error;
      const saved = data as Cliente;
      setClientes((prev) =>
        [...prev, saved].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      );
      showToast('Cliente registrado 💗');
      return saved;
    }
  };

  const deleteCliente = async (id: string) => {
    const tieneEncargos = encargos.some((e) => e.cliente_id === id);
    if (tieneEncargos) {
      showToast('No puedes eliminar este cliente porque tiene encargos registrados.', 'error');
      return;
    }
    if (demoMode || simulationModeRef.current) {
      const next = clientes.filter((c) => c.id !== id);
      setClientes(next);
      persistDemoState({ clientes: next });
      showToast('Cliente eliminado', 'info');
      return;
    }
    if (!supabase) return;
    const { error } = await supabase.from('clientes').delete().eq('id', id);
    if (error) {
      showToast('No se pudo eliminar el cliente.', 'error');
      throw error;
    }
    setClientes((prev) => prev.filter((c) => c.id !== id));
    showToast('Cliente eliminado', 'info');
  };

  // Ingredientes
  const saveIngrediente = async (
    ingData: Omit<Ingrediente, 'id'> & { id?: string }
  ): Promise<Ingrediente> => {
    if (demoMode || simulationModeRef.current) {
      if (ingData.id) {
        const next = ingredientes.map((i) => (i.id === ingData.id ? { ...i, ...ingData } : i));
        const found = next.find((i) => i.id === ingData.id)!;
        setIngredientes(next);
        persistDemoState({ ingredientes: next });
        showToast('Ingrediente actualizado · Recetas recalculadas ✨');
        return found;
      }
      const created: Ingrediente = { ...ingData, id: genLocalId('ing') };
      const next = [...ingredientes, created].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      setIngredientes(next);
      persistDemoState({ ingredientes: next });
      showToast('Ingrediente agregado');
      return created;
    }

    if (!supabase) throw new Error('Supabase no configurado');
    const payload = {
      nombre: ingData.nombre,
      unidad: ingData.unidad,
      presentacion_cantidad: ingData.presentacion_cantidad,
      precio_usd: ingData.precio_usd,
      precio_original: ingData.precio_original,
      moneda_original: ingData.moneda_original,
      tasa_cambio: ingData.tasa_cambio,
      notas: ingData.notas,
    };

    if (ingData.id) {
      const { data, error } = await supabase
        .from('ingredientes')
        .update(payload)
        .eq('id', ingData.id)
        .select()
        .single();
      if (error) throw error;
      const saved: Ingrediente = {
        ...(data as Ingrediente),
        presentacion_cantidad: Number(data.presentacion_cantidad),
        precio_usd: Number(data.precio_usd),
        precio_original: Number(data.precio_original),
        tasa_cambio: Number(data.tasa_cambio),
      };
      setIngredientes((prev) =>
        prev
          .map((i) => (i.id === saved.id ? saved : i))
          .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      );
      showToast('Precio actualizado · Todas las recetas se recalcularon ✨');
      return saved;
    } else {
      const { data, error } = await supabase
        .from('ingredientes')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      const saved: Ingrediente = {
        ...(data as Ingrediente),
        presentacion_cantidad: Number(data.presentacion_cantidad),
        precio_usd: Number(data.precio_usd),
        precio_original: Number(data.precio_original),
        tasa_cambio: Number(data.tasa_cambio),
      };
      setIngredientes((prev) =>
        [...prev, saved].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      );
      showToast('Ingrediente agregado');
      return saved;
    }
  };

  const deleteIngrediente = async (id: string) => {
    const enUso = recetas.some((r) => r.ingredientes.some((ri) => ri.ingrediente_id === id));
    if (enUso) {
      showToast('Este ingrediente se usa en una receta. Quítalo de la receta primero.', 'error');
      return;
    }
    if (demoMode || simulationModeRef.current) {
      const next = ingredientes.filter((i) => i.id !== id);
      setIngredientes(next);
      persistDemoState({ ingredientes: next });
      showToast('Ingrediente eliminado', 'info');
      return;
    }
    if (!supabase) return;
    const { error } = await supabase.from('ingredientes').delete().eq('id', id);
    if (error) {
      showToast('No se pudo eliminar el ingrediente.', 'error');
      throw error;
    }
    setIngredientes((prev) => prev.filter((i) => i.id !== id));
    showToast('Ingrediente eliminado', 'info');
  };

  // Recetas
  const saveReceta = async (
    recetaData: Omit<Receta, 'id' | 'ingredientes'> & { id?: string },
    items: RecetaIngrediente[]
  ): Promise<Receta> => {
    if (demoMode || simulationModeRef.current) {
      if (recetaData.id) {
        const updated: Receta = {
          ...recetaData,
          id: recetaData.id,
          ingredientes: items,
        };
        const next = recetas.map((r) => (r.id === updated.id ? updated : r));
        setRecetas(next);
        persistDemoState({ recetas: next });
        showToast('Receta actualizada 🎂');
        return updated;
      }
      const created: Receta = {
        ...recetaData,
        id: genLocalId('rec'),
        ingredientes: items,
      };
      const next = [...recetas, created].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      setRecetas(next);
      persistDemoState({ recetas: next });
      showToast('Receta guardada en el catálogo 🎂');
      return created;
    }

    if (!supabase) throw new Error('Supabase no configurado');
    const payload = {
      nombre: recetaData.nombre,
      descripcion: recetaData.descripcion,
      porciones: recetaData.porciones,
      tipo_costo_indirecto: recetaData.tipo_costo_indirecto,
      costo_indirecto_valor: recetaData.costo_indirecto_valor,
      costo_empaque_usd: recetaData.costo_empaque_usd,
      margen_ganancia_pct: recetaData.margen_ganancia_pct,
      precio_venta_manual_usd: recetaData.precio_venta_manual_usd,
      usar_precio_manual: recetaData.usar_precio_manual,
      activa: recetaData.activa,
    };

    let recetaId = recetaData.id;
    if (recetaId) {
      const { error } = await supabase.from('recetas').update(payload).eq('id', recetaId);
      if (error) throw error;
      await supabase.from('receta_ingredientes').delete().eq('receta_id', recetaId);
    } else {
      const { data, error } = await supabase.from('recetas').insert(payload).select().single();
      if (error) throw error;
      recetaId = data.id;
    }

    if (items.length > 0 && recetaId) {
      const { error: ingErr } = await supabase.from('receta_ingredientes').insert(
        items.map((it) => ({
          receta_id: recetaId,
          ingrediente_id: it.ingrediente_id,
          cantidad: it.cantidad,
        }))
      );
      if (ingErr) throw ingErr;
    }

    await reloadAllData();
    showToast(recetaData.id ? 'Receta actualizada 🎂' : 'Receta guardada 🎂');
    return {
      ...recetaData,
      id: recetaId!,
      ingredientes: items,
    };
  };

  const deleteReceta = async (id: string) => {
    if (demoMode || simulationModeRef.current) {
      const next = recetas.filter((r) => r.id !== id);
      setRecetas(next);
      persistDemoState({ recetas: next });
      showToast('Receta eliminada', 'info');
      return;
    }
    if (!supabase) return;
    const { error } = await supabase.from('recetas').delete().eq('id', id);
    if (error) throw error;
    setRecetas((prev) => prev.filter((r) => r.id !== id));
    showToast('Receta eliminada', 'info');
  };

  // Subir foto de referencia de torta
  const uploadFotoReferencia = async (file: File): Promise<string> => {
    if (demoMode || simulationModeRef.current || !supabase) {
      // Convertir a DataURL comprimido/local en modo demo
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
        reader.readAsDataURL(file);
      });
    }

    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const path = `tortas/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage
      .from('referencias-pedidos')
      .upload(path, file, { upsert: true, cacheControl: '3600' });

    if (error) {
      // Fallback limpio a base64 si el bucket aún no fue creado
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          showToast('Imagen guardada en el pedido (recuerda crear el bucket Storage en Supabase)', 'info');
          resolve(String(reader.result || ''));
        };
        reader.onerror = () => reject(error);
        reader.readAsDataURL(file);
      });
    }

    const { data } = supabase.storage.from('referencias-pedidos').getPublicUrl(path);
    return data.publicUrl;
  };

  // Encargos
  const saveEncargo = async (
    encargoData: Omit<Encargo, 'id' | 'numero_encargo' | 'items' | 'pagos' | 'creado_en'> & {
      id?: string;
    },
    items: EncargoItem[],
    abonoInicial?: Omit<PagoEncargo, 'id' | 'encargo_id'>
  ): Promise<Encargo> => {
    if (demoMode || simulationModeRef.current) {
      if (encargoData.id) {
        const existing = encargos.find((e) => e.id === encargoData.id);
        const updated: Encargo = {
          ...(existing || {
            numero_encargo: 100 + encargos.length + 1,
            pagos: [],
            creado_en: new Date().toISOString(),
          }),
          ...encargoData,
          id: encargoData.id,
          items,
        };
        const next = encargos.map((e) => (e.id === updated.id ? updated : e));
        setEncargos(next);
        persistDemoState({ encargos: next });
        showToast('Encargo actualizado ✨');
        return updated;
      }

      const newId = genLocalId('enc');
      const nextNum =
        encargos.reduce((max, e) => Math.max(max, e.numero_encargo || 0), 100) + 1;
      const pagos: PagoEncargo[] = abonoInicial
        ? [{ ...abonoInicial, id: genLocalId('pago'), encargo_id: newId }]
        : [];
      const created: Encargo = {
        ...encargoData,
        id: newId,
        numero_encargo: nextNum,
        items,
        pagos,
        creado_en: new Date().toISOString(),
      };
      const next = [...encargos, created].sort((a, b) =>
        a.fecha_entrega.localeCompare(b.fecha_entrega)
      );
      setEncargos(next);
      persistDemoState({ encargos: next });
      showToast(`Encargo #${nextNum} guardado 🎂`);
      return created;
    }

    if (!supabase) throw new Error('Supabase no configurado');
    const payload = {
      cliente_id: encargoData.cliente_id,
      fecha_entrega: encargoData.fecha_entrega,
      hora_entrega: encargoData.hora_entrega,
      estado: encargoData.estado,
      detalles: encargoData.detalles,
      foto_referencia_url: encargoData.foto_referencia_url,
      total_usd: encargoData.total_usd,
      total_original: encargoData.total_original,
      moneda_original: encargoData.moneda_original,
      tasa_cambio: encargoData.tasa_cambio,
      tipo_tasa: encargoData.tipo_tasa,
      costo_estimado_usd: encargoData.costo_estimado_usd,
    };

    let encargoId = encargoData.id;
    let numeroEncargo = 0;

    if (encargoId) {
      const { data, error } = await supabase
        .from('encargos')
        .update(payload)
        .eq('id', encargoId)
        .select()
        .single();
      if (error) throw error;
      numeroEncargo = Number(data.numero_encargo);
      await supabase.from('encargo_items').delete().eq('encargo_id', encargoId);
    } else {
      const { data, error } = await supabase
        .from('encargos')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      encargoId = data.id;
      numeroEncargo = Number(data.numero_encargo);
    }

    if (items.length > 0 && encargoId) {
      const { error: itemsErr } = await supabase.from('encargo_items').insert(
        items.map((it) => ({
          encargo_id: encargoId,
          receta_id: it.receta_id || null,
          nombre_producto: it.nombre_producto,
          cantidad: it.cantidad,
          escala: it.escala || 1,
          precio_unitario_usd: it.precio_unitario_usd,
          costo_unitario_usd: it.costo_unitario_usd,
          notas_item: it.notas_item || '',
        }))
      );
      if (itemsErr) throw itemsErr;
    }

    if (abonoInicial && encargoId) {
      const { error: pagoErr } = await supabase.from('pagos_encargo').insert({
        encargo_id: encargoId,
        fecha: abonoInicial.fecha,
        monto_usd: abonoInicial.monto_usd,
        monto_original: abonoInicial.monto_original,
        moneda_original: abonoInicial.moneda_original,
        tasa_cambio: abonoInicial.tasa_cambio,
        tipo_tasa: abonoInicial.tipo_tasa,
        metodo_pago: abonoInicial.metodo_pago,
        referencia: abonoInicial.referencia,
        notas: abonoInicial.notas,
      });
      if (pagoErr) throw pagoErr;
    }

    await reloadAllData();
    showToast(encargoData.id ? `Encargo #${numeroEncargo} actualizado ✨` : `Encargo #${numeroEncargo} registrado 🎂`);
    return {
      ...encargoData,
      id: encargoId!,
      numero_encargo: numeroEncargo,
      items,
      pagos: [],
      creado_en: new Date().toISOString(),
    };
  };

  const updateEstadoEncargo = async (id: string, estado: EstadoEncargo) => {
    const target = encargos.find((e) => e.id === id);
    const shouldCelebrate =
      target &&
      estado === 'entregado' &&
      target.estado !== 'entregado' &&
      calcularResumenEncargo(target).estaPagado;

    if (demoMode || simulationModeRef.current) {
      const next = encargos.map((e) => (e.id === id ? { ...e, estado } : e));
      setEncargos(next);
      persistDemoState({ encargos: next });
      if (shouldCelebrate) {
        lanzarCelebracion();
        showToast('¡Encargo entregado y pagado! ¡Excelente trabajo! 🎉');
      } else {
        showToast('Estado actualizado');
      }
      return;
    }

    if (!supabase) return;
    const { error } = await supabase.from('encargos').update({ estado }).eq('id', id);
    if (error) throw error;
    setEncargos((prev) => prev.map((e) => (e.id === id ? { ...e, estado } : e)));
    if (shouldCelebrate) {
      lanzarCelebracion();
      showToast('¡Encargo entregado y pagado! ¡Excelente trabajo! 🎉');
    } else {
      showToast('Estado actualizado');
    }
  };

  const deleteEncargo = async (id: string) => {
    if (demoMode || simulationModeRef.current) {
      const next = encargos.filter((e) => e.id !== id);
      setEncargos(next);
      persistDemoState({ encargos: next });
      showToast('Encargo eliminado', 'info');
      return;
    }
    if (!supabase) return;
    const { error } = await supabase.from('encargos').delete().eq('id', id);
    if (error) throw error;
    setEncargos((prev) => prev.filter((e) => e.id !== id));
    showToast('Encargo eliminado', 'info');
  };

  const addPagoEncargo = async (
    encargoId: string,
    pagoData: Omit<PagoEncargo, 'id' | 'encargo_id'>
  ) => {
    const target = encargos.find((e) => e.id === encargoId);
    const prevPagado = target ? calcularResumenEncargo(target).estaPagado : false;

    if (demoMode || simulationModeRef.current) {
      const newPago: PagoEncargo = {
        ...pagoData,
        id: genLocalId('pago'),
        encargo_id: encargoId,
      };
      const next = encargos.map((e) =>
        e.id === encargoId ? { ...e, pagos: [...e.pagos, newPago] } : e
      );
      setEncargos(next);
      persistDemoState({ encargos: next });
      const updated = next.find((e) => e.id === encargoId);
      if (
        updated &&
        !prevPagado &&
        updated.estado === 'entregado' &&
        calcularResumenEncargo(updated).estaPagado
      ) {
        lanzarCelebracion();
        showToast('¡Pago completado y pedido entregado! 🎉');
      } else {
        showToast('Abono registrado 💵');
      }
      return;
    }

    if (!supabase) return;
    const { data, error } = await supabase
      .from('pagos_encargo')
      .insert({
        encargo_id: encargoId,
        fecha: pagoData.fecha,
        monto_usd: pagoData.monto_usd,
        monto_original: pagoData.monto_original,
        moneda_original: pagoData.moneda_original,
        tasa_cambio: pagoData.tasa_cambio,
        tipo_tasa: pagoData.tipo_tasa,
        metodo_pago: pagoData.metodo_pago,
        referencia: pagoData.referencia,
        notas: pagoData.notas,
      })
      .select()
      .single();
    if (error) throw error;

    const saved: PagoEncargo = {
      ...(data as PagoEncargo),
      monto_usd: Number(data.monto_usd),
      monto_original: Number(data.monto_original),
      tasa_cambio: Number(data.tasa_cambio),
    };

    let celebrate = false;
    setEncargos((prev) =>
      prev.map((e) => {
        if (e.id !== encargoId) return e;
        const updated = { ...e, pagos: [...e.pagos, saved] };
        if (
          !prevPagado &&
          updated.estado === 'entregado' &&
          calcularResumenEncargo(updated).estaPagado
        ) {
          celebrate = true;
        }
        return updated;
      })
    );

    if (celebrate) {
      lanzarCelebracion();
      showToast('¡Pago completado y pedido entregado! 🎉');
    } else {
      showToast('Abono registrado 💵');
    }
  };

  const deletePagoEncargo = async (encargoId: string, pagoId: string) => {
    if (demoMode || simulationModeRef.current) {
      const next = encargos.map((e) =>
        e.id === encargoId
          ? { ...e, pagos: e.pagos.filter((p) => p.id !== pagoId) }
          : e
      );
      setEncargos(next);
      persistDemoState({ encargos: next });
      showToast('Pago eliminado', 'info');
      return;
    }
    if (!supabase) return;
    const { error } = await supabase.from('pagos_encargo').delete().eq('id', pagoId);
    if (error) throw error;
    setEncargos((prev) =>
      prev.map((e) =>
        e.id === encargoId ? { ...e, pagos: e.pagos.filter((p) => p.id !== pagoId) } : e
      )
    );
    showToast('Pago eliminado', 'info');
  };

  // Gastos
  const saveGasto = async (gastoData: Omit<Gasto, 'id'> & { id?: string }): Promise<Gasto> => {
    if (demoMode || simulationModeRef.current) {
      if (gastoData.id) {
        const next = gastos.map((g) => (g.id === gastoData.id ? { ...g, ...gastoData } : g));
        const found = next.find((g) => g.id === gastoData.id)!;
        setGastos(next);
        persistDemoState({ gastos: next });
        showToast('Gasto actualizado');
        return found;
      }
      const created: Gasto = { ...gastoData, id: genLocalId('gasto') };
      const next = [created, ...gastos].sort((a, b) => b.fecha.localeCompare(a.fecha));
      setGastos(next);
      persistDemoState({ gastos: next });
      showToast('Gasto registrado 🧾');
      return created;
    }

    if (!supabase) throw new Error('Supabase no configurado');
    const payload = {
      fecha: gastoData.fecha,
      categoria: gastoData.categoria,
      descripcion: gastoData.descripcion,
      monto_usd: gastoData.monto_usd,
      monto_original: gastoData.monto_original,
      moneda_original: gastoData.moneda_original,
      tasa_cambio: gastoData.tasa_cambio,
      tipo_tasa: gastoData.tipo_tasa,
      metodo_pago: gastoData.metodo_pago,
      notas: gastoData.notas,
    };

    if (gastoData.id) {
      const { data, error } = await supabase
        .from('gastos')
        .update(payload)
        .eq('id', gastoData.id)
        .select()
        .single();
      if (error) throw error;
      const saved: Gasto = {
        ...(data as Gasto),
        monto_usd: Number(data.monto_usd),
        monto_original: Number(data.monto_original),
        tasa_cambio: Number(data.tasa_cambio),
      };
      setGastos((prev) => prev.map((g) => (g.id === saved.id ? saved : g)));
      showToast('Gasto actualizado');
      return saved;
    } else {
      const { data, error } = await supabase.from('gastos').insert(payload).select().single();
      if (error) throw error;
      const saved: Gasto = {
        ...(data as Gasto),
        monto_usd: Number(data.monto_usd),
        monto_original: Number(data.monto_original),
        tasa_cambio: Number(data.tasa_cambio),
      };
      setGastos((prev) => [saved, ...prev].sort((a, b) => b.fecha.localeCompare(a.fecha)));
      showToast('Gasto registrado 🧾');
      return saved;
    }
  };

  const deleteGasto = async (id: string) => {
    if (demoMode || simulationModeRef.current) {
      const next = gastos.filter((g) => g.id !== id);
      setGastos(next);
      persistDemoState({ gastos: next });
      showToast('Gasto eliminado', 'info');
      return;
    }
    if (!supabase) return;
    const { error } = await supabase.from('gastos').delete().eq('id', id);
    if (error) throw error;
    setGastos((prev) => prev.filter((g) => g.id !== id));
    showToast('Gasto eliminado', 'info');
  };

  // Videotutoriales
  const saveVideotutorial = async (
    videoData: Omit<Videotutorial, 'id'> & { id?: string }
  ) => {
    if (demoMode || simulationModeRef.current) {
      if (videoData.id) {
        const next = videotutoriales.map((v) =>
          v.id === videoData.id ? { ...v, ...videoData } : v
        );
        setVideotutoriales(next);
        persistDemoState({ videotutoriales: next });
        showToast('Video actualizado 🎬');
        return;
      }
      const created: Videotutorial = { ...videoData, id: genLocalId('vid') };
      const next = [...videotutoriales, created];
      setVideotutoriales(next);
      persistDemoState({ videotutoriales: next });
      showToast('Videotutorial agregado 🎬');
      return;
    }

    if (!supabase) return;
    const payload = {
      titulo: videoData.titulo,
      descripcion: videoData.descripcion,
      url: videoData.url,
      categoria: videoData.categoria,
      orden: videoData.orden,
    };
    if (videoData.id) {
      const { data, error } = await supabase
        .from('videotutoriales')
        .update(payload)
        .eq('id', videoData.id)
        .select()
        .single();
      if (error) throw error;
      setVideotutoriales((prev) =>
        prev.map((v) => (v.id === videoData.id ? (data as Videotutorial) : v))
      );
      showToast('Video actualizado 🎬');
    } else {
      const { data, error } = await supabase
        .from('videotutoriales')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      setVideotutoriales((prev) => [...prev, data as Videotutorial]);
      showToast('Videotutorial agregado 🎬');
    }
  };

  const deleteVideotutorial = async (id: string) => {
    if (demoMode || simulationModeRef.current) {
      const next = videotutoriales.filter((v) => v.id !== id);
      setVideotutoriales(next);
      persistDemoState({ videotutoriales: next });
      showToast('Video eliminado', 'info');
      return;
    }
    if (!supabase) return;
    const { error } = await supabase.from('videotutoriales').delete().eq('id', id);
    if (error) throw error;
    setVideotutoriales((prev) => prev.filter((v) => v.id !== id));
    showToast('Video eliminado', 'info');
  };

  return (
    <AppContext.Provider
      value={{
        isSupabaseConfigured,
        session,
        user: session?.user ?? null,
        authLoading,
        demoMode,
        enterDemoMode,
        exitDemoMode,
        signIn,
        signOut,
        loadingData,
        tasas,
        loadingTasas,
        clientes,
        ingredientes,
        recetas,
        encargos,
        gastos,
        videotutoriales,
        reloadAllData,
        updateTasas,
        refreshTasasFromAPI,
        saveCliente,
        deleteCliente,
        saveIngrediente,
        deleteIngrediente,
        saveReceta,
        deleteReceta,
        saveEncargo,
        updateEstadoEncargo,
        deleteEncargo,
        addPagoEncargo,
        deletePagoEncargo,
        uploadFotoReferencia,
        saveGasto,
        deleteGasto,
        saveVideotutorial,
        deleteVideotutorial,
        textoGrande,
        toggleTextoGrande,
        vozActiva,
        toggleVozActiva,
        speakWelcome,
        musicaActiva,
        musicaSonando,
        toggleMusicaActiva,
        startMusic,
        ensureMusicPlaying,
        starRainActive,
        triggerStarRain,
        robotTourActive,
        startRobotTour,
        stopRobotTour,
        clearDemoData,
        loadSampleDemoData,
        seedBaseIngredientes,
        showTour,
        setShowTour,
        tourNoAuto,
        setTourNoAuto,
        finishTour,
        toast,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe usarse dentro de AppProvider');
  return ctx;
}
