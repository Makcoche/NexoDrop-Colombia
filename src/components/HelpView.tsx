import React, { useState, useEffect } from 'react';
import {
  HelpCircle,
  PhoneCall,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { formatMoney } from '../utils/formatters';
import { useApp } from '../context/AppContext';

export const HelpView: React.FC = () => {
  const { currentCountry, calculateMargin, platformSplitConfig } = useApp();
  const isVE = currentCountry === 'VE';
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Freight & Margin calculator widget synced to active country
  const [costoArticulo, setCostoArticulo] = useState<number>(isVE ? 15 : 40000);
  const [precioCobro, setPrecioCobro] = useState<number>(isVE ? 38 : 89000);
  const [fleteNacional, setFleteNacional] = useState<number>(
    isVE ? platformSplitConfig.costo_flete_promedio_usd || 5 : platformSplitConfig.costo_flete_promedio_cop || 15000
  );

  useEffect(() => {
    if (isVE) {
      setCostoArticulo(15);
      setPrecioCobro(38);
      setFleteNacional(platformSplitConfig.costo_flete_promedio_usd || 5);
    } else {
      setCostoArticulo(40000);
      setPrecioCobro(89000);
      setFleteNacional(platformSplitConfig.costo_flete_promedio_cop || 15000);
    }
  }, [isVE, platformSplitConfig.costo_flete_promedio_cop, platformSplitConfig.costo_flete_promedio_usd]);

  const margin = calculateMargin(precioCobro, costoArticulo, fleteNacional, currentCountry);

  const faqs = [
    {
      q: '¿Cómo funciona el flujo de dropshipping en Colombia y Venezuela con NexoDrop?',
      a: '1. Seleccionas tu país (Colombia en COP o Venezuela en USD/VES) y exploras el catálogo con stock auditado.\n2. Defines tu precio de venta, agregas el producto a tu tienda virtual y usas el Asistente Gemini para generar anuncios y landing pages.\n3. Recibes los pedidos de tus clientes (contraentrega o transferencia).\n4. El proveedor mayorista alista el paquete y registra la guía (Coordinadora, Servientrega, Interrapidísimo en CO; MRW, Tealca, Zoom, Domesa en VE).\n5. Cuando la transportadora entrega y recauda, tus ganancias quedan listas para retiro en tu cuenta bancaria.',
    },
    {
      q: '¿Qué transportadoras nacionales maneja la plataforma en cada país?',
      a: 'En Colombia: Coordinadora Mercantil, Servientrega, Interrapidísimo, Envia Colvanes y TCC.\nEn Venezuela: MRW, Tealca, Grupo Zoom, Domesa y Delivery Motorizado (Gran Caracas y Valencia).\nLa guía y URL de seguimiento se registran directamente en el detalle de cada orden.',
    },
    {
      q: '¿Cómo se manejan las novedades de entrega (cliente ausente, dirección errónea)?',
      a: 'Cuando una transportadora no puede entregar en el primer intento, puedes reportar una novedad en el pedido. El vendedor o el operador de soporte se comunica inmediatamente por WhatsApp con el cliente para corregir la dirección o reprogramar la entrega antes de que el paquete sea devuelto.',
    },
    {
      q: '¿Por qué las ganancias aparecen como estimadas y cómo se calcula la comisión?',
      a: `El flete puede variar según peso volumétrico y ciudad de destino. NexoDrop deduce un ${platformSplitConfig.comision_plataforma_porcentaje}% de comisión de plataforma sobre el valor cobrado (configurable por administración), el costo mayorista y el flete confirmado para liquidar tu ganancia neta.`,
    },
    {
      q: '¿Cómo funciona el Asistente de IA Gemini sin alucinaciones?',
      a: 'El asistente se conecta de manera segura con Gemini Flash desde el servidor y utiliza exclusivamente los atributos técnicos suministrados por el proveedor o vendedor. No inventa materiales, registros sanitarios inexistentes ni garantías falsas.',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-zinc-900 tracking-tight flex items-center gap-2">
            <HelpCircle className="w-6 h-6 text-emerald-600" />
            Centro de Ayuda y Guía Operativa
          </h1>
          <p className="text-xs text-zinc-500">
            Aprende cómo operar tu negocio de dropshipping en Colombia y Venezuela y calcula tus márgenes con precisión.
          </p>
        </div>
        <div className="text-xs font-semibold px-3 py-1.5 bg-zinc-100 rounded-lg text-zinc-700">
          Soporte: Lun - Sáb, 8am a 6pm
        </div>
      </div>

      {/* Interactive Freight & Profit Calculator Widget */}
      <div className="bg-gradient-to-br from-emerald-900 to-zinc-900 text-white p-6 rounded-3xl shadow-xl space-y-6">
        <div>
          <span className="text-emerald-400 font-bold text-xs uppercase tracking-wider block mb-1">
            Herramienta Operativa ({isVE ? 'Venezuela • USD' : 'Colombia • COP'})
          </span>
          <h2 className="text-xl font-extrabold">
            Simulador de Fletes y Ganancia {isVE ? 'en Venezuela' : 'Contraentrega en Colombia'}
          </h2>
          <p className="text-xs text-zinc-300 mt-1 max-w-xl">
            Simula rápidamente cuánto te queda en el bolsillo después de descontar el costo mayorista, el flete de la
            transportadora y la comisión de la plataforma ({platformSplitConfig.comision_plataforma_porcentaje}%).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-zinc-900">
          <div className="bg-white p-4 rounded-2xl space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              1. Costo del Producto ({isVE ? 'USD' : 'COP'})
            </label>
            <input
              type="number"
              step={isVE ? '0.5' : '1000'}
              value={costoArticulo}
              onChange={(e) => setCostoArticulo(Number(e.target.value) || 0)}
              className="w-full text-base font-extrabold text-zinc-900 focus:outline-hidden"
            />
            <span className="text-[10px] text-zinc-400 block">Cobrado por el proveedor mayorista</span>
          </div>

          <div className="bg-white p-4 rounded-2xl space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              2. Precio Cobrado al Cliente ({isVE ? 'USD' : 'COP'})
            </label>
            <input
              type="number"
              step={isVE ? '0.5' : '1000'}
              value={precioCobro}
              onChange={(e) => setPrecioCobro(Number(e.target.value) || 0)}
              className="w-full text-base font-extrabold text-emerald-700 focus:outline-hidden"
            />
            <span className="text-[10px] text-zinc-400 block">Total en tu tienda o WhatsApp</span>
          </div>

          <div className="bg-white p-4 rounded-2xl space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              3. Flete Nacional Promedio ({isVE ? 'USD' : 'COP'})
            </label>
            <input
              type="number"
              step={isVE ? '0.5' : '500'}
              value={fleteNacional}
              onChange={(e) => setFleteNacional(Number(e.target.value) || 0)}
              className="w-full text-base font-extrabold text-zinc-900 focus:outline-hidden"
            />
            <span className="text-[10px] text-zinc-400 block">
              {isVE ? 'Tarifa promedio MRW / Tealca / Zoom' : 'Tarifa promedio Coordinadora / Servientrega'}
            </span>
          </div>
        </div>

        {/* Results bar */}
        <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 border border-white/10 text-xs">
          <div>
            <span className="text-zinc-400 block">
              Comisión NexoDrop ({platformSplitConfig.comision_plataforma_porcentaje}%):
            </span>
            <span className="font-bold text-white text-sm">
              {formatMoney(margin.comisionPlataforma, currentCountry)}
            </span>
          </div>
          <div>
            <span className="text-zinc-400 block">Margen porcentual:</span>
            <span className="font-bold text-emerald-400 text-sm">{margin.margenPorcentaje}% sobre venta</span>
          </div>
          <div className="text-right">
            <span className="text-emerald-300 font-semibold block">Ganancia estimada neta por unidad:</span>
            <span className="text-2xl font-black text-emerald-400">
              {formatMoney(margin.gananciaEstimada, currentCountry)}
            </span>
          </div>
        </div>
      </div>

      {/* Operational FAQ Accordion */}
      <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-xs space-y-4">
        <h3 className="font-bold text-base text-zinc-900 flex items-center gap-2 border-b border-zinc-100 pb-3">
          <HelpCircle className="w-5 h-5 text-emerald-600" />
          Preguntas Frecuentes Operativas
        </h3>

        <div className="space-y-3">
          {faqs.map((faq, index) => {
            const isOpen = openFaq === index;
            return (
              <div key={index} className="border border-zinc-200 rounded-xl overflow-hidden">
                <button
                  onClick={() => setOpenFaq(isOpen ? null : index)}
                  className="w-full text-left p-4 font-bold text-xs sm:text-sm text-zinc-800 bg-zinc-50/50 hover:bg-zinc-100/70 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <span>{faq.q}</span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-zinc-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="p-4 bg-white text-xs text-zinc-600 leading-relaxed whitespace-pre-line border-t border-zinc-100">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Support & Contact Card */}
      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h4 className="font-bold text-base flex items-center gap-2">
            <PhoneCall className="w-5 h-5 text-emerald-700" />
            ¿Necesitas ayuda con un pedido o proveedor?
          </h4>
          <p className="text-xs text-emerald-800">
            Nuestro equipo de soporte y novedades logísticas está disponible para destrabar entregas en Colombia y Venezuela.
          </p>
        </div>
        <a
          href={isVE ? 'https://wa.me/584128901234' : 'https://wa.me/573124589201'}
          target="_blank"
          rel="noreferrer"
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors shadow-md shadow-emerald-600/20 text-center shrink-0"
        >
          Contactar Mesa de Soporte ({isVE ? 'Venezuela' : 'Colombia'})
        </a>
      </div>
    </div>
  );
};
