import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { formatMoney } from '../utils/formatters';
import { ColombiaFlag, VenezuelaFlag } from './CountryFlags';
import { PayoutMethod, CountryCode } from '../types';
import {
  Wallet,
  Landmark,
  Percent,
  ArrowUpRight,
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertCircle,
  Sliders,
  DollarSign,
  Building2,
  Store,
  Truck,
  Sparkles,
  FileCheck,
  RefreshCw,
  Phone,
  Mail,
  User,
  CreditCard,
  History,
  Lock,
  ChevronRight,
  Info,
} from 'lucide-react';

interface Props {
  onNavigateToOrders?: () => void;
  onNavigateToCatalog?: () => void;
}

export const PayoutsConfigView: React.FC<Props> = ({ onNavigateToOrders, onNavigateToCatalog }) => {
  const {
    currentUser,
    currentCountry,
    payoutAccounts,
    savePayoutAccount,
    getPayoutAccount,
    platformSplitConfig,
    updatePlatformSplitConfig,
    withdrawalRequests,
    createWithdrawalRequest,
    updateWithdrawalRequestStatus,
    getUserAvailableBalance,
    orders,
  } = useApp();

  const isSupplier = currentUser?.rol === 'proveedor';
  const isAdmin = currentUser?.rol === 'admin';
  const currentAccount = getPayoutAccount();

  const [activeTab, setActiveTab] = useState<'cuenta' | 'split' | 'retiros' | 'admin_config'>('cuenta');

  // Withdrawal Account Form State
  const [paisCuenta, setPaisCuenta] = useState<CountryCode>(currentAccount?.pais || currentUser?.pais || currentCountry);
  const [metodo, setMetodo] = useState<PayoutMethod>(currentAccount?.metodo || (paisCuenta === 'VE' ? 'pago_movil_ve' : 'bancolombia'));
  const [bancoNombre, setBancoNombre] = useState(currentAccount?.banco_nombre || (paisCuenta === 'VE' ? 'Banesco Banco Universal (0134)' : 'Bancolombia'));
  const [tipoCuenta, setTipoCuenta] = useState(currentAccount?.tipo_cuenta || 'ahorros');
  const [numeroCuenta, setNumeroCuenta] = useState(currentAccount?.numero_cuenta || '');
  const [titularNombre, setTitularNombre] = useState(currentAccount?.titular_nombre || currentUser?.nombre || '');
  const [tipoDocumento, setTipoDocumento] = useState(currentAccount?.tipo_documento || (paisCuenta === 'VE' ? 'CI' : 'CC'));
  const [numeroDocumento, setNumeroDocumento] = useState(currentAccount?.numero_documento || currentUser?.documento_identidad || '');
  const [telefonoContacto, setTelefonoContacto] = useState(currentAccount?.telefono_contacto || currentUser?.telefono || '');
  const [correoContacto, setCorreoContacto] = useState(currentAccount?.correo_contacto || currentUser?.correo || '');
  const [accountSavedFeedback, setAccountSavedFeedback] = useState(false);
  const [savingAccount, setSavingAccount] = useState(false);

  // New Withdrawal Modal / Form State
  const balanceInfo = getUserAvailableBalance();
  const [withdrawAmountInput, setWithdrawAmountInput] = useState<number>(
    balanceInfo.saldoDisponible > 0 ? balanceInfo.saldoDisponible : currentCountry === 'CO' ? 50000 : 10
  );
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawSuccessFeedback, setWithdrawSuccessFeedback] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  // Simulator State for Profit Split
  const defaultSimPrice = currentCountry === 'CO' ? 89900 : 25;
  const defaultSimCost = currentCountry === 'CO' ? 38000 : 11;
  const [simPrice, setSimPrice] = useState<number>(defaultSimPrice);
  const [simCost, setSimCost] = useState<number>(defaultSimCost);
  const [simShipping, setSimShipping] = useState<number>(currentCountry === 'CO' ? 15000 : 5);

  // Admin Split Settings State
  const [adminPlatformFee, setAdminPlatformFee] = useState<number>(platformSplitConfig.comision_plataforma_porcentaje);
  const [adminMinWithdrawalCOP, setAdminMinWithdrawalCOP] = useState<number>(platformSplitConfig.monto_minimo_retiro_cop);
  const [adminMinWithdrawalUSD, setAdminMinWithdrawalUSD] = useState<number>(platformSplitConfig.monto_minimo_retiro_usd);
  const [adminPayoutDays, setAdminPayoutDays] = useState<string>(platformSplitConfig.dias_liquidacion);
  const [adminConfigSavedFeedback, setAdminConfigSavedFeedback] = useState(false);

  // Sync payout account form when user/country/account changes
  useEffect(() => {
    const targetCountry: CountryCode = currentAccount?.pais || currentCountry;
    setPaisCuenta(targetCountry);
    setMetodo(currentAccount?.metodo || (targetCountry === 'VE' ? 'pago_movil_ve' : 'bancolombia'));
    setBancoNombre(
      currentAccount?.banco_nombre ||
        (targetCountry === 'VE' ? 'Banesco Banco Universal (0134)' : 'Bancolombia')
    );
    setTipoCuenta(currentAccount?.tipo_cuenta || (targetCountry === 'VE' ? 'pago_movil' : 'ahorros'));
    setNumeroCuenta(currentAccount?.numero_cuenta || '');
    setTitularNombre(currentAccount?.titular_nombre || currentUser?.nombre || '');
    setTipoDocumento(currentAccount?.tipo_documento || (targetCountry === 'VE' ? 'CI' : 'CC'));
    setNumeroDocumento(currentAccount?.numero_documento || currentUser?.documento_identidad || '');
    setTelefonoContacto(currentAccount?.telefono_contacto || currentUser?.telefono || '');
    setCorreoContacto(currentAccount?.correo_contacto || currentUser?.correo || '');
  }, [currentAccount?.id, currentUser?.id, currentCountry]);

  // Sync withdrawal default amount when balance or country changes
  useEffect(() => {
    setWithdrawAmountInput(
      balanceInfo.saldoDisponible > 0
        ? balanceInfo.saldoDisponible
        : currentCountry === 'CO'
        ? platformSplitConfig.monto_minimo_retiro_cop
        : platformSplitConfig.monto_minimo_retiro_usd
    );
    setWithdrawError(null);
  }, [balanceInfo.saldoDisponible, currentCountry, platformSplitConfig.monto_minimo_retiro_cop, platformSplitConfig.monto_minimo_retiro_usd]);

  // Sync simulator ranges when switching Colombia / Venezuela
  useEffect(() => {
    setSimPrice(currentCountry === 'CO' ? 89900 : 25);
    setSimCost(currentCountry === 'CO' ? 38000 : 11);
    setSimShipping(currentCountry === 'CO' ? 15000 : 5);
  }, [currentCountry]);

  // Sync admin settings when hydrated from Firestore
  useEffect(() => {
    setAdminPlatformFee(platformSplitConfig.comision_plataforma_porcentaje);
    setAdminMinWithdrawalCOP(platformSplitConfig.monto_minimo_retiro_cop);
    setAdminMinWithdrawalUSD(platformSplitConfig.monto_minimo_retiro_usd);
    setAdminPayoutDays(platformSplitConfig.dias_liquidacion);
  }, [platformSplitConfig]);

  // Simulation calculations
  const simSplit = useMemo(() => {
    const feePct = adminPlatformFee || platformSplitConfig.comision_plataforma_porcentaje;
    const platformFee = Math.round(simPrice * (feePct / 100));
    const shipping = simShipping;
    const supplierBase = simCost;
    const sellerProfit = Math.max(0, simPrice - supplierBase - shipping - platformFee);

    const supplierPct = simPrice > 0 ? Math.round((supplierBase / simPrice) * 100) : 0;
    const sellerPct = simPrice > 0 ? Math.round((sellerProfit / simPrice) * 100) : 0;
    const platformPct = simPrice > 0 ? Math.round((platformFee / simPrice) * 100) : 0;
    const shippingPct = simPrice > 0 ? Math.round((shipping / simPrice) * 100) : 0;

    return {
      price: simPrice,
      supplierBase,
      supplierPct,
      sellerProfit,
      sellerPct,
      platformFee,
      platformPct,
      shipping,
      shippingPct,
    };
  }, [simPrice, simCost, simShipping, adminPlatformFee, platformSplitConfig.comision_plataforma_porcentaje]);

  // Handle saving bank/withdrawal account
  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!numeroCuenta.trim() || !titularNombre.trim() || !numeroDocumento.trim()) return;

    setSavingAccount(true);
    try {
      await savePayoutAccount({
        id: currentAccount?.id,
        pais: paisCuenta,
        metodo,
        banco_nombre: bancoNombre,
        tipo_cuenta: tipoCuenta as any,
        numero_cuenta: numeroCuenta.trim(),
        titular_nombre: titularNombre.trim(),
        tipo_documento: tipoDocumento as any,
        numero_documento: numeroDocumento.trim(),
        telefono_contacto: telefonoContacto.trim(),
        correo_contacto: correoContacto.trim(),
      });
      setAccountSavedFeedback(true);
      setTimeout(() => setAccountSavedFeedback(false), 3000);
    } catch (err) {
      console.error('Error saving payout account:', err);
    } finally {
      setSavingAccount(false);
    }
  };

  // Handle requesting a new withdrawal
  const handleRequestWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawError(null);
    const minRequired =
      currentCountry === 'CO'
        ? platformSplitConfig.monto_minimo_retiro_cop
        : platformSplitConfig.monto_minimo_retiro_usd;

    if (withdrawAmountInput < minRequired) {
      setWithdrawError(`El monto mínimo de retiro es ${formatMoney(minRequired, currentCountry)}.`);
      return;
    }
    if (withdrawAmountInput > balanceInfo.saldoDisponible) {
      setWithdrawError('El monto solicitado supera tu saldo disponible para retiro.');
      return;
    }

    setWithdrawing(true);
    try {
      await createWithdrawalRequest(withdrawAmountInput, currentCountry === 'CO' ? 'COP' : 'USD');
      setWithdrawSuccessFeedback(true);
      setTimeout(() => setWithdrawSuccessFeedback(false), 3500);
    } catch (err) {
      console.error('Error creating withdrawal:', err);
      setWithdrawError('No se pudo procesar la solicitud de retiro. Intenta nuevamente.');
    } finally {
      setWithdrawing(false);
    }
  };

  // Handle admin split config save
  const handleSaveAdminConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await updatePlatformSplitConfig({
      comision_plataforma_porcentaje: Number(adminPlatformFee),
      monto_minimo_retiro_cop: Number(adminMinWithdrawalCOP),
      monto_minimo_retiro_usd: Number(adminMinWithdrawalUSD),
      dias_liquidacion: adminPayoutDays,
    });
    setAdminConfigSavedFeedback(true);
    setTimeout(() => setAdminConfigSavedFeedback(false), 3000);
  };

  // Preset methods per country
  const methodsColombia: { id: PayoutMethod; label: string; bank: string; type: any }[] = [
    { id: 'bancolombia', label: 'Bancolombia (Ahorros / Corriente)', bank: 'Bancolombia', type: 'ahorros' },
    { id: 'nequi', label: 'Nequi (Depósito Digital a Celular)', bank: 'Nequi Colombia', type: 'digital' },
    { id: 'daviplata', label: 'Daviplata (Billetera Móvil Davivienda)', bank: 'Daviplata', type: 'digital' },
    { id: 'davivienda', label: 'Davivienda', bank: 'Davivienda', type: 'ahorros' },
    { id: 'banco_bogota', label: 'Banco de Bogotá (Grupo Aval)', bank: 'Banco de Bogotá', type: 'ahorros' },
    { id: 'otro_banco_co', label: 'Otro Banco Nacional (BBVA, Colpatria, etc.)', bank: 'Banco Nacional', type: 'ahorros' },
  ];

  const methodsVenezuela: { id: PayoutMethod; label: string; bank: string; type: any }[] = [
    { id: 'pago_movil_ve', label: 'Pago Móvil Interbancario (VES)', bank: 'Banesco / BDV / Mercantil Pago Móvil', type: 'pago_movil' },
    { id: 'banesco_ve', label: 'Banesco Banco Universal (Transferencia)', bank: 'Banesco Banco Universal', type: 'corriente' },
    { id: 'banco_venezuela_ve', label: 'Banco de Venezuela (BDV)', bank: 'Banco de Venezuela', type: 'corriente' },
    { id: 'mercantil_ve', label: 'Banco Mercantil', bank: 'Banco Mercantil', type: 'ahorros' },
    { id: 'binance_usdt', label: 'Binance Pay / USDT (Cripto Estable)', bank: 'Binance Pay (USDT BEP-20 / TRC-20)', type: 'usdt_wallet' },
    { id: 'zelle', label: 'Zelle (Transferencia Directa USD)', bank: 'Zelle Wells Fargo / BoA / Chase', type: 'zelle_email' },
    { id: 'transferencia_usd', label: 'Cuenta en Dólares Custodia / Moneda Extranjera', bank: 'Cuenta Custodia USD', type: 'corriente' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Top Main Banner */}
      <div className="bg-white p-6 sm:p-7 rounded-3xl border border-zinc-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-black">
              <Landmark className="w-6 h-6 text-emerald-600" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-zinc-900 tracking-tight">
                  Cuentas de Retiro & División de Ganancias
                </h1>
                <span className="bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-emerald-200">
                  {isSupplier ? 'Liquidaciones Proveedor' : isAdmin ? 'Control Central Admin' : 'Cobro de Ganancias Vendedor'}
                </span>
              </div>
              <p className="text-xs text-zinc-500 mt-0.5">
                Configura tu cuenta bancaria para recibir fondos de pedidos entregados y consulta la división porcentual transparente del precio entre Proveedor, Usuario y Plataforma.
              </p>
            </div>
          </div>
        </div>

        {/* Quick Country Indicator */}
        <div className="flex items-center gap-2 bg-zinc-50 p-2 rounded-2xl border border-zinc-200 shrink-0">
          {currentCountry === 'CO' ? (
            <div className="flex items-center gap-2 text-xs font-semibold px-2 text-zinc-700">
              <ColombiaFlag className="w-5 h-4 rounded-xs shadow-2xs inline" />
              <span>Colombia • Moneda COP ($)</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs font-semibold px-2 text-zinc-700">
              <VenezuelaFlag className="w-5 h-4 rounded-xs shadow-2xs inline" />
              <span>Venezuela • Moneda USD / VES</span>
            </div>
          )}
        </div>
      </div>

      {/* Financial Health KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Saldo Disponible */}
        <div className="bg-white p-5 rounded-3xl border border-zinc-200/90 shadow-xs relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between text-zinc-500 text-xs font-semibold uppercase tracking-wider mb-2">
            <span>Saldo Listo para Retiro</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-black text-emerald-700 tracking-tight">
              {formatMoney(balanceInfo.saldoDisponible, currentCountry)}
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Fondos de pedidos entregados y confirmados
            </p>
          </div>
          <div className="pt-3 border-t border-zinc-150 mt-3 flex items-center justify-between">
            <button
              onClick={() => setActiveTab('retiros')}
              disabled={balanceInfo.saldoDisponible <= 0}
              className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <span>Solicitar Retiro</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] text-zinc-400 font-medium">Corte semanal</span>
          </div>
        </div>

        {/* Card 2: Saldo en Tránsito */}
        <div className="bg-white p-5 rounded-3xl border border-zinc-200/90 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-zinc-500 text-xs font-semibold uppercase tracking-wider mb-2">
            <span>Saldo en Tránsito</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Truck className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-black text-blue-700 tracking-tight">
              {formatMoney(balanceInfo.saldoEnTransito, currentCountry)}
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              En reparto con guía o en alistamiento
            </p>
          </div>
          <div className="pt-3 border-t border-zinc-150 mt-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500">Pasa a disponible al entregar</span>
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
          </div>
        </div>

        {/* Card 3: Cuenta Bancaria Configurada */}
        <div className="bg-white p-5 rounded-3xl border border-zinc-200/90 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-zinc-500 text-xs font-semibold uppercase tracking-wider mb-2">
            <span>Cuenta Destino</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-extrabold text-zinc-900 truncate">
                {currentAccount?.banco_nombre || 'Sin cuenta registrada'}
              </span>
              {currentAccount?.verificada && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              )}
            </div>
            <p className="text-xs font-mono text-zinc-600 mt-1 font-semibold truncate">
              {currentAccount?.numero_cuenta ? `No. ${currentAccount.numero_cuenta}` : 'Configura tu cuenta'}
            </p>
          </div>
          <div className="pt-3 border-t border-zinc-150 mt-3 flex items-center justify-between">
            <button
              onClick={() => setActiveTab('cuenta')}
              className="text-xs font-bold text-zinc-700 hover:text-emerald-700 cursor-pointer"
            >
              {currentAccount ? 'Actualizar Datos' : 'Registrar Cuenta'}
            </button>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${currentAccount?.verificada ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700'}`}>
              {currentAccount?.verificada ? 'Verificada' : 'Pendiente'}
            </span>
          </div>
        </div>

        {/* Card 4: Comisión Plataforma */}
        <div className="bg-white p-5 rounded-3xl border border-zinc-200/90 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-zinc-500 text-xs font-semibold uppercase tracking-wider mb-2">
            <span>Comisión Plataforma</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-black text-zinc-900 tracking-tight">
              {platformSplitConfig.comision_plataforma_porcentaje}%
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Por software, pasarela y gestión contraentrega
            </p>
          </div>
          <div className="pt-3 border-t border-zinc-150 mt-3 flex items-center justify-between">
            <button
              onClick={() => setActiveTab('split')}
              className="text-xs font-bold text-zinc-700 hover:text-emerald-700 cursor-pointer"
            >
              Ver Split Completo
            </button>
            <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.5 rounded-sm">
              0% Costos Ocultos
            </span>
          </div>
        </div>
      </div>

      {/* Inner Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-zinc-200 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('cuenta')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'cuenta'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-zinc-600 hover:bg-zinc-100'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>1. Cuenta de Retiro Bancaria</span>
        </button>

        <button
          onClick={() => setActiveTab('split')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'split'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-zinc-600 hover:bg-zinc-100'
          }`}
        >
          <Percent className="w-4 h-4" />
          <span>2. División de Ganancias & Split Producto</span>
        </button>

        <button
          onClick={() => setActiveTab('retiros')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'retiros'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-zinc-600 hover:bg-zinc-100'
          }`}
        >
          <History className="w-4 h-4" />
          <span>3. Solicitudes de Retiro & Historial ({withdrawalRequests.length})</span>
        </button>

        {isAdmin && (
          <button
            onClick={() => setActiveTab('admin_config')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'admin_config'
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'text-zinc-600 hover:bg-zinc-100'
            }`}
          >
            <Sliders className="w-4 h-4 text-amber-400" />
            <span>Configuración Global Admin (%)</span>
          </button>
        )}
      </div>

      {/* TAB 1: Configuración de Cuenta de Retiro Bancaria */}
      {activeTab === 'cuenta' && (
        <div className="bg-white rounded-3xl border border-zinc-200 p-6 sm:p-8 space-y-6 shadow-xs max-w-4xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-150 pb-5">
            <div>
              <h2 className="text-lg font-black text-zinc-900 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-600" />
                {isSupplier
                  ? 'Cuenta Bancaria de Liquidación de Bodega'
                  : 'Cuenta Bancaria para Retiro de Ganancias'}
              </h2>
              <p className="text-xs text-zinc-500">
                {isSupplier
                  ? 'Aquí transferimos el costo mayorista de cada producto despachado y entregado por las transportadoras.'
                  : 'Aquí recibirás las ganancias netas de tus ventas contraentrega sin intermediarios ni demoras.'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-zinc-500">País de la cuenta:</span>
              <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setPaisCuenta('CO');
                    setMetodo('bancolombia');
                    setBancoNombre('Bancolombia');
                    setTipoDocumento('CC');
                  }}
                  className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1 ${
                    paisCuenta === 'CO' ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-600'
                  }`}
                >
                  <ColombiaFlag className="w-3.5 h-2.5 inline" />
                  <span>CO</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaisCuenta('VE');
                    setMetodo('pago_movil_ve');
                    setBancoNombre('Banesco Banco Universal (0134)');
                    setTipoDocumento('CI');
                  }}
                  className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1 ${
                    paisCuenta === 'VE' ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-600'
                  }`}
                >
                  <VenezuelaFlag className="w-3.5 h-2.5 inline" />
                  <span>VE</span>
                </button>
              </div>
            </div>
          </div>

          {accountSavedFeedback && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>¡Cuenta de retiro guardada y verificada exitosamente para tus próximas liquidaciones!</span>
            </div>
          )}

          <form onSubmit={handleSaveAccount} className="space-y-5">
            {/* Bank / Method selector */}
            <div>
              <label className="block text-xs font-bold text-zinc-800 mb-2">
                Selecciona tu Banco o Método de Pago ({paisCuenta === 'CO' ? 'Colombia' : 'Venezuela'}) *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {(paisCuenta === 'CO' ? methodsColombia : methodsVenezuela).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMetodo(m.id);
                      setBancoNombre(m.bank);
                      setTipoCuenta(m.type);
                    }}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                      metodo === m.id
                        ? 'bg-emerald-50/80 border-emerald-600 ring-2 ring-emerald-600/20 text-emerald-950 font-bold'
                        : 'bg-zinc-50 border-zinc-200 hover:bg-zinc-100 text-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{m.bank}</span>
                      {metodo === m.id && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                    </div>
                    <span className="text-[10px] text-zinc-500 font-medium">{m.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Account Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-bold text-zinc-800 mb-1">
                  Nombre de la Entidad Bancaria o Billetera *
                </label>
                <input
                  type="text"
                  required
                  value={bancoNombre}
                  onChange={(e) => setBancoNombre(e.target.value)}
                  placeholder="Ej: Bancolombia / Nequi / Banesco"
                  className="w-full text-xs font-semibold p-3 bg-zinc-50 border border-zinc-300 rounded-2xl focus:bg-white focus:border-emerald-600 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-800 mb-1">
                  Tipo de Cuenta *
                </label>
                <select
                  value={tipoCuenta}
                  onChange={(e) => setTipoCuenta(e.target.value as any)}
                  className="w-full text-xs p-3 bg-zinc-50 border border-zinc-300 rounded-2xl focus:bg-white focus:border-emerald-600 focus:outline-hidden font-semibold text-zinc-800"
                >
                  <option value="ahorros">Cuenta de Ahorros</option>
                  <option value="corriente">Cuenta Corriente</option>
                  <option value="digital">Billetera Digital / Nequi / Daviplata</option>
                  <option value="pago_movil">Pago Móvil (Teléfono + Cédula)</option>
                  <option value="usdt_wallet">Billetera USDT (Binance Pay / TRC20 / BEP20)</option>
                  <option value="zelle_email">Correo Electrónico Zelle</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-zinc-800 mb-1">
                  Número de Cuenta / Teléfono / Correo de Retiro *
                </label>
                <input
                  type="text"
                  required
                  value={numeroCuenta}
                  onChange={(e) => setNumeroCuenta(e.target.value)}
                  placeholder={
                    metodo === 'nequi' || metodo === 'pago_movil_ve'
                      ? 'Ej: 312 458 9201 ó 0414-1234567'
                      : metodo === 'zelle'
                      ? 'correo@dominio.com'
                      : 'Ej: 245-891044-12'
                  }
                  className="w-full text-xs font-mono font-bold p-3 bg-zinc-50 border border-zinc-300 rounded-2xl focus:bg-white focus:border-emerald-600 focus:outline-hidden text-zinc-900"
                />
                <span className="text-[10px] text-zinc-400 mt-1 block">
                  Verifica que los dígitos sean exactos para evitar devoluciones bancarias.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-800 mb-1">
                  Nombre Completo del Titular de la Cuenta *
                </label>
                <input
                  type="text"
                  required
                  value={titularNombre}
                  onChange={(e) => setTitularNombre(e.target.value)}
                  placeholder="Nombre y apellido tal como aparece en el banco"
                  className="w-full text-xs font-bold p-3 bg-zinc-50 border border-zinc-300 rounded-2xl focus:bg-white focus:border-emerald-600 focus:outline-hidden"
                />
              </div>
            </div>

            {/* Document and Contact */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-zinc-800 mb-1">
                  Tipo de Documento *
                </label>
                <select
                  value={tipoDocumento}
                  onChange={(e) => setTipoDocumento(e.target.value as any)}
                  className="w-full text-xs p-3 bg-zinc-50 border border-zinc-300 rounded-2xl focus:bg-white focus:border-emerald-600 focus:outline-hidden font-semibold"
                >
                  <option value="CC">Cédula de Ciudadanía (CC)</option>
                  <option value="NIT">NIT (Empresas / Jurídico)</option>
                  <option value="CE">Cédula de Extranjería (CE)</option>
                  <option value="CI">Cédula de Identidad (V / E)</option>
                  <option value="RIF">RIF (Venezuela)</option>
                  <option value="PASAPORTE">Pasaporte</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-800 mb-1">
                  Número de Identificación *
                </label>
                <input
                  type="text"
                  required
                  value={numeroDocumento}
                  onChange={(e) => setNumeroDocumento(e.target.value)}
                  placeholder="Ej: 1020304050 ó J-12345678-0"
                  className="w-full text-xs font-semibold p-3 bg-zinc-50 border border-zinc-300 rounded-2xl focus:bg-white focus:border-emerald-600 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-800 mb-1">
                  Teléfono de Notificación WhatsApp
                </label>
                <input
                  type="text"
                  value={telefonoContacto}
                  onChange={(e) => setTelefonoContacto(e.target.value)}
                  placeholder={paisCuenta === 'CO' ? '+57 312 458 9201' : '+58 412 555 0199'}
                  className="w-full text-xs font-semibold p-3 bg-zinc-50 border border-zinc-300 rounded-2xl focus:bg-white focus:border-emerald-600 focus:outline-hidden"
                />
              </div>
            </div>

            {/* Security Guarantee Notice */}
            <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-200 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-xs space-y-0.5 text-zinc-600">
                <span className="font-bold text-zinc-800 block">Seguridad & Cumplimiento Financiero</span>
                <p>
                  Tus datos bancarios se encuentran encriptados y protegidos. Las transferencias se realizan automáticamente a tu cuenta registrada los días de liquidación ({platformSplitConfig.dias_liquidacion}).
                </p>
              </div>
            </div>

            {/* Submit button */}
            <div className="pt-2 flex items-center justify-end">
              <button
                type="submit"
                disabled={savingAccount}
                className="px-6 py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold text-xs rounded-2xl shadow-md shadow-emerald-600/25 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {savingAccount ? (
                  <span>Guardando Datos Bancarios...</span>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Guardar y Verificar Cuenta de Retiro</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: Porcentajes de Ganancia & Split sobre el Producto (Simulador en Vivo) */}
      {activeTab === 'split' && (
        <div className="space-y-6">
          {/* Concept Header Card */}
          <div className="bg-white rounded-3xl border border-zinc-200 p-6 sm:p-7 shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Percent className="w-5 h-5 text-emerald-600" />
                  <h2 className="text-lg font-black text-zinc-900">
                    Estructura & Porcentajes de Ganancia sobre el Producto
                  </h2>
                </div>
                <p className="text-xs text-zinc-500 max-w-2xl">
                  En NexoDrop operamos con un modelo de reparto transparente donde cada parte conoce exactamente su rentabilidad y costos antes de publicar o despachar.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                  Modelo Contraentrega Garantizado
                </span>
              </div>
            </div>

            {/* Split breakdown 4 pillars */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6 pt-5 border-t border-zinc-150">
              {/* Pillar 1: Bodega / Proveedor */}
              <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-1.5">
                <div className="flex items-center justify-between text-zinc-700">
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-blue-600" />
                    1. Proveedor Mayorista
                  </span>
                  <span className="text-xs font-black text-blue-700">~{simSplit.supplierPct}%</span>
                </div>
                <p className="text-xs text-zinc-500">
                  Costo base mayorista de adquisición. El proveedor recibe el 100% de este valor garantizado para reponer stock.
                </p>
              </div>

              {/* Pillar 2: Vendedor / Usuario */}
              <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-1.5">
                <div className="flex items-center justify-between text-emerald-950">
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <Store className="w-4 h-4 text-emerald-600" />
                    2. Vendedor / Tienda
                  </span>
                  <span className="text-xs font-black text-emerald-700">~{simSplit.sellerPct}%</span>
                </div>
                <p className="text-xs text-emerald-800">
                  Margen neto de comercialización. Es la ganancia directa que entra a tu cuenta de retiro por pautar y cerrar la venta.
                </p>
              </div>

              {/* Pillar 3: Plataforma NexoDrop */}
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                <div className="flex items-center justify-between text-amber-950">
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-600" />
                    3. Plataforma NexoDrop
                  </span>
                  <span className="text-xs font-black text-amber-700">{platformSplitConfig.comision_plataforma_porcentaje}%</span>
                </div>
                <p className="text-xs text-amber-800">
                  Comisión por tecnología, pasarela de recaudo contraentrega, catálogo conectado, API y soporte de novedades.
                </p>
              </div>

              {/* Pillar 4: Transportadora */}
              <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-1.5">
                <div className="flex items-center justify-between text-zinc-700">
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <Truck className="w-4 h-4 text-zinc-700" />
                    4. Flete Transportadora
                  </span>
                  <span className="text-xs font-black text-zinc-800">~{simSplit.shippingPct}%</span>
                </div>
                <p className="text-xs text-zinc-500">
                  Costo del flete y recaudo en efectivo en domicilio cobrado por transportadoras aliadas oficiales.
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Live Simulator */}
          <div className="bg-white rounded-3xl border border-zinc-200 p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex items-center justify-between border-b border-zinc-150 pb-4">
              <div>
                <h3 className="font-extrabold text-base text-zinc-900 flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-emerald-600" />
                  Simulador Interactivo de Split sobre Cualquier Producto
                </h3>
                <p className="text-xs text-zinc-500">
                  Ajusta los valores para visualizar en tiempo real cómo se reparte el dinero cobrado al cliente.
                </p>
              </div>
            </div>

            {/* Sliders / Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div className="space-y-2 p-4 bg-zinc-50 rounded-2xl border border-zinc-200">
                <label className="flex items-center justify-between text-xs font-bold text-zinc-800">
                  <span>Precio de Venta al Público:</span>
                  <span className="text-emerald-700 font-black text-sm">
                    {formatMoney(simPrice, currentCountry)}
                  </span>
                </label>
                <input
                  type="range"
                  min={simCost + simShipping + (currentCountry === 'CO' ? 5000 : 2)}
                  max={currentCountry === 'CO' ? 250000 : 80}
                  step={currentCountry === 'CO' ? 1000 : 1}
                  value={simPrice}
                  onChange={(e) => setSimPrice(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-zinc-400 font-mono">
                  <span>Mín: {formatMoney(simCost + simShipping + (currentCountry === 'CO' ? 5000 : 2), currentCountry)}</span>
                  <span>Máx: {formatMoney(currentCountry === 'CO' ? 250000 : 80, currentCountry)}</span>
                </div>
              </div>

              <div className="space-y-2 p-4 bg-zinc-50 rounded-2xl border border-zinc-200">
                <label className="flex items-center justify-between text-xs font-bold text-zinc-800">
                  <span>Costo Mayorista / Bodega:</span>
                  <span className="text-blue-700 font-black text-sm">
                    {formatMoney(simCost, currentCountry)}
                  </span>
                </label>
                <input
                  type="range"
                  min={currentCountry === 'CO' ? 15000 : 5}
                  max={currentCountry === 'CO' ? 120000 : 45}
                  step={currentCountry === 'CO' ? 1000 : 1}
                  value={simCost}
                  onChange={(e) => setSimCost(Number(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-zinc-400 font-mono">
                  <span>Base Proveedor</span>
                  <span>100% Transferido</span>
                </div>
              </div>

              <div className="space-y-2 p-4 bg-zinc-50 rounded-2xl border border-zinc-200">
                <label className="flex items-center justify-between text-xs font-bold text-zinc-800">
                  <span>Flete Logístico Estimado:</span>
                  <span className="text-zinc-700 font-black text-sm">
                    {formatMoney(simShipping, currentCountry)}
                  </span>
                </label>
                <input
                  type="range"
                  min={currentCountry === 'CO' ? 10000 : 3}
                  max={currentCountry === 'CO' ? 25000 : 9}
                  step={currentCountry === 'CO' ? 1000 : 0.5}
                  value={simShipping}
                  onChange={(e) => setSimShipping(Number(e.target.value))}
                  className="w-full accent-zinc-700 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-zinc-400 font-mono">
                  <span>Tarifa Transportadora</span>
                  <span>Pago Contraentrega</span>
                </div>
              </div>
            </div>

            {/* Visual Color Split Bar */}
            <div className="space-y-3 pt-2">
              <span className="text-xs font-bold text-zinc-700 block">
                Distribución Porcentual del Dinero Cobrado ({formatMoney(simPrice, currentCountry)}):
              </span>
              <div className="h-6 w-full rounded-xl overflow-hidden flex shadow-inner border border-zinc-200">
                <div
                  style={{ width: `${Math.max(4, simSplit.supplierPct)}%` }}
                  className="bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center truncate px-1"
                  title={`Proveedor: ${formatMoney(simSplit.supplierBase, currentCountry)} (${simSplit.supplierPct}%)`}
                >
                  Bodega {simSplit.supplierPct}%
                </div>
                <div
                  style={{ width: `${Math.max(4, simSplit.sellerPct)}%` }}
                  className="bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center truncate px-1"
                  title={`Vendedor: ${formatMoney(simSplit.sellerProfit, currentCountry)} (${simSplit.sellerPct}%)`}
                >
                  Vendedor {simSplit.sellerPct}%
                </div>
                <div
                  style={{ width: `${Math.max(4, simSplit.shippingPct)}%` }}
                  className="bg-zinc-700 text-white text-[10px] font-bold flex items-center justify-center truncate px-1"
                  title={`Flete: ${formatMoney(simSplit.shipping, currentCountry)} (${simSplit.shippingPct}%)`}
                >
                  Flete {simSplit.shippingPct}%
                </div>
                <div
                  style={{ width: `${Math.max(4, simSplit.platformPct)}%` }}
                  className="bg-amber-500 text-zinc-950 text-[10px] font-black flex items-center justify-center truncate px-1"
                  title={`NexoDrop: ${formatMoney(simSplit.platformFee, currentCountry)} (${simSplit.platformPct}%)`}
                >
                  NexoDrop {simSplit.platformPct}%
                </div>
              </div>
            </div>

            {/* Summary Breakdown Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200">
                <span className="text-[10px] font-bold text-blue-900 uppercase tracking-wider block">
                  1. Liquidación al Proveedor
                </span>
                <p className="text-lg font-black text-blue-800 mt-1">
                  {formatMoney(simSplit.supplierBase, currentCountry)}
                </p>
                <p className="text-[10px] text-blue-700 mt-0.5 font-medium">
                  {simSplit.supplierPct}% del precio final
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
                <span className="text-[10px] font-bold text-emerald-900 uppercase tracking-wider block">
                  2. Ganancia Neta al Vendedor
                </span>
                <p className="text-lg font-black text-emerald-700 mt-1">
                  +{formatMoney(simSplit.sellerProfit, currentCountry)}
                </p>
                <p className="text-[10px] text-emerald-800 mt-0.5 font-semibold">
                  {simSplit.sellerPct}% de margen directo
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200">
                <span className="text-[10px] font-bold text-zinc-700 uppercase tracking-wider block">
                  3. Flete & Transporte
                </span>
                <p className="text-lg font-black text-zinc-800 mt-1">
                  {formatMoney(simSplit.shipping, currentCountry)}
                </p>
                <p className="text-[10px] text-zinc-500 mt-0.5 font-medium">
                  {simSplit.shippingPct}% logística de entrega
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
                <span className="text-[10px] font-bold text-amber-900 uppercase tracking-wider block">
                  4. Comisión Plataforma
                </span>
                <p className="text-lg font-black text-amber-800 mt-1">
                  {formatMoney(simSplit.platformFee, currentCountry)}
                </p>
                <p className="text-[10px] text-amber-700 mt-0.5 font-medium">
                  {simSplit.platformPct}% fijo ({platformSplitConfig.comision_plataforma_porcentaje}%)
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Solicitudes de Retiro & Historial de Liquidaciones */}
      {activeTab === 'retiros' && (
        <div className="space-y-6">
          {/* Request Withdrawal Action Panel */}
          <div className="bg-white rounded-3xl border border-zinc-200 p-6 sm:p-7 shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-150 pb-5">
              <div>
                <h3 className="text-lg font-black text-zinc-900 flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-emerald-600" />
                  Solicitar Retiro de Fondos
                </h3>
                <p className="text-xs text-zinc-500">
                  Transfiere tus ganancias acumuladas de pedidos entregados directamente a tu cuenta bancaria verificada.
                </p>
              </div>

              <div className="text-right">
                <span className="text-xs text-zinc-400 block font-medium">Saldo disponible actual:</span>
                <span className="text-xl font-black text-emerald-700">
                  {formatMoney(balanceInfo.saldoDisponible, currentCountry)}
                </span>
              </div>
            </div>

            {withdrawSuccessFeedback && (
              <div className="mt-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2 animate-in fade-in">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>
                  ¡Solicitud de retiro enviada con éxito! Será procesada y transferida en el próximo corte ({platformSplitConfig.dias_liquidacion}).
                </span>
              </div>
            )}

            {withdrawError && (
              <div className="mt-4 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold flex items-center gap-2 animate-in fade-in">
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                <span>{withdrawError}</span>
              </div>
            )}

            {!currentAccount ? (
              <div className="mt-5 p-5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-3">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <AlertCircle className="w-5 h-5 text-amber-600" />
                  <span>Primero debes registrar tu cuenta bancaria de retiro</span>
                </div>
                <p>
                  Para procesar tus transferencias, ingresa tus datos en la pestaña "1. Cuenta de Retiro Bancaria".
                </p>
                <button
                  onClick={() => setActiveTab('cuenta')}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs cursor-pointer shadow-xs"
                >
                  Registrar Mi Cuenta Ahora
                </button>
              </div>
            ) : balanceInfo.saldoDisponible <= 0 ? (
              <div className="mt-5 p-5 rounded-2xl bg-zinc-50 border border-zinc-200 text-zinc-600 text-xs flex items-center justify-between">
                <div>
                  <span className="font-bold text-zinc-800 block">No tienes saldo disponible para retiro en este momento.</span>
                  <p className="text-zinc-500 mt-0.5">
                    Tus ganancias se habilitarán automáticamente cuando tus pedidos en tránsito sean entregados por las transportadoras.
                  </p>
                </div>
                {onNavigateToOrders && (
                  <button
                    onClick={onNavigateToOrders}
                    className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white font-bold rounded-xl text-xs shrink-0 cursor-pointer"
                  >
                    Ver Mis Pedidos
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={handleRequestWithdrawal} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-zinc-800 mb-1">
                      Monto a Retirar ({currentCountry === 'CO' ? 'COP' : 'USD'}) *
                    </label>
                    <div className="relative">
                      <DollarSign className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3.5" />
                      <input
                        type="number"
                        min={currentCountry === 'CO' ? platformSplitConfig.monto_minimo_retiro_cop : platformSplitConfig.monto_minimo_retiro_usd}
                        max={balanceInfo.saldoDisponible}
                        step={currentCountry === 'CO' ? 1000 : 1}
                        value={withdrawAmountInput}
                        onChange={(e) => setWithdrawAmountInput(Number(e.target.value))}
                        className="w-full pl-10 pr-3 py-3 text-xs font-black text-emerald-800 bg-zinc-50 border border-zinc-300 rounded-2xl focus:bg-white focus:border-emerald-600 focus:outline-hidden"
                        required
                      />
                    </div>
                    <span className="text-[10px] text-zinc-400 mt-1 block">
                      Mínimo de retiro: {formatMoney(currentCountry === 'CO' ? platformSplitConfig.monto_minimo_retiro_cop : platformSplitConfig.monto_minimo_retiro_usd, currentCountry)}
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-800 mb-1">
                      Cuenta Destino Verificada
                    </label>
                    <div className="p-3 bg-zinc-50 border border-zinc-200 rounded-2xl text-xs space-y-0.5">
                      <span className="font-bold text-zinc-900 block truncate">
                        {currentAccount.banco_nombre} • {currentAccount.tipo_cuenta.toUpperCase()}
                      </span>
                      <span className="text-zinc-500 font-mono text-[11px] block truncate">
                        No. {currentAccount.numero_cuenta} ({currentAccount.titular_nombre})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={withdrawing}
                    className="px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-emerald-600/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {withdrawing ? (
                      <span>Procesando Solicitud...</span>
                    ) : (
                      <>
                        <ArrowUpRight className="w-4 h-4" />
                        <span>Confirmar Solicitud de Retiro ({formatMoney(withdrawAmountInput, currentCountry)})</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Withdrawal History Table */}
          <div className="bg-white rounded-3xl border border-zinc-200 p-6 sm:p-7 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-150 pb-3">
              <h4 className="font-extrabold text-sm text-zinc-900 flex items-center gap-2">
                <History className="w-4 h-4 text-emerald-600" />
                Historial de Retiros & Comprobantes de Pago
              </h4>
              <span className="text-xs text-zinc-400 font-medium">
                {withdrawalRequests.length} transferencias registradas
              </span>
            </div>

            {withdrawalRequests.length === 0 ? (
              <div className="text-center py-8 space-y-2">
                <Clock className="w-10 h-10 text-zinc-300 mx-auto" />
                <p className="text-xs text-zinc-500 font-semibold">
                  Aún no has solicitado retiros de fondos.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-400 font-bold uppercase tracking-wider text-[10px]">
                      <th className="pb-3 px-2">ID & Fecha</th>
                      <th className="pb-3 px-2">Monto Retirado</th>
                      <th className="pb-3 px-2">Cuenta Destino</th>
                      <th className="pb-3 px-2">Estado</th>
                      <th className="pb-3 px-2 text-right">Comprobante</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {withdrawalRequests.map((req) => (
                      <tr key={req.id} className="hover:bg-zinc-50/80 transition-colors">
                        <td className="py-3.5 px-2">
                          <span className="font-mono font-bold text-zinc-800 block">{req.id}</span>
                          <span className="text-[10px] text-zinc-400">
                            {new Date(req.fecha_solicitud).toLocaleDateString('es-CO', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </td>
                        <td className="py-3.5 px-2 font-black text-sm text-emerald-700">
                          {formatMoney(req.monto, req.pais)}
                        </td>
                        <td className="py-3.5 px-2 max-w-xs truncate">
                          <span className="font-semibold text-zinc-800 block truncate">{req.metodo}</span>
                          <span className="text-[10px] text-zinc-400 truncate block">
                            {req.cuenta_destino_resumen}
                          </span>
                        </td>
                        <td className="py-3.5 px-2">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold capitalize inline-flex items-center gap-1 ${
                              req.estado === 'completado'
                                ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                : req.estado === 'en_proceso'
                                ? 'bg-blue-100 text-blue-900 border border-blue-200'
                                : req.estado === 'rechazado'
                                ? 'bg-rose-100 text-rose-900 border border-rose-200'
                                : 'bg-amber-100 text-amber-900 border border-amber-200'
                            }`}
                          >
                            {req.estado === 'completado' && <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                            {req.estado.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3.5 px-2 text-right">
                          {isAdmin && (req.estado === 'pendiente' || req.estado === 'en_proceso') ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  updateWithdrawalRequestStatus(
                                    req.id,
                                    'completado',
                                    `COMP-${req.pais}-${req.id.slice(-4).toUpperCase()}`
                                  )
                                }
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold rounded-lg cursor-pointer"
                              >
                                Completar
                              </button>
                              <button
                                type="button"
                                onClick={() => updateWithdrawalRequestStatus(req.id, 'rechazado')}
                                className="px-2.5 py-1 bg-rose-100 hover:bg-rose-200 text-rose-800 text-[10px] font-bold rounded-lg cursor-pointer"
                              >
                                Rechazar
                              </button>
                            </div>
                          ) : req.comprobante_url ? (
                            <span className="font-mono text-[11px] font-bold text-zinc-700 bg-zinc-100 px-2 py-1 rounded-md border border-zinc-200">
                              {req.comprobante_url}
                            </span>
                          ) : (
                            <span className="text-[11px] text-zinc-400 italic">
                              {req.estado === 'rechazado' ? 'Rechazada' : 'En validación'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Admin Central Split & Withdrawal Configuration */}
      {activeTab === 'admin_config' && isAdmin && (
        <div className="bg-white rounded-3xl border border-zinc-200 p-6 sm:p-8 space-y-6 shadow-xs max-w-3xl">
          <div className="border-b border-zinc-150 pb-4">
            <h3 className="font-extrabold text-base text-zinc-900 flex items-center gap-2">
              <Sliders className="w-5 h-5 text-amber-500" />
              Parámetros Globales de Comisiones & Límites (Solo Administrador)
            </h3>
            <p className="text-xs text-zinc-500">
              Modifica la comisión que retiene la plataforma NexoDrop sobre el precio de cada producto y las políticas de retiro.
            </p>
          </div>

          {adminConfigSavedFeedback && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>¡Parámetros de comisiones y retiros actualizados globalmente para toda la red!</span>
            </div>
          )}

          <form onSubmit={handleSaveAdminConfig} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-zinc-800 mb-1">
                Porcentaje de Comisión de Plataforma (%) *
              </label>
              <div className="relative">
                <Percent className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3.5" />
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={adminPlatformFee}
                  onChange={(e) => setAdminPlatformFee(Number(e.target.value))}
                  className="w-full pl-10 pr-3 py-3 text-xs font-black text-amber-800 bg-zinc-50 border border-zinc-300 rounded-2xl focus:bg-white focus:border-emerald-600 focus:outline-hidden"
                  required
                />
              </div>
              <span className="text-[10px] text-zinc-400 mt-1 block">
                Porcentaje deducido del precio final cobrado en cada orden entregada.
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-zinc-800 mb-1">
                  Monto Mínimo de Retiro Colombia (COP) *
                </label>
                <input
                  type="number"
                  min={10000}
                  step={5000}
                  value={adminMinWithdrawalCOP}
                  onChange={(e) => setAdminMinWithdrawalCOP(Number(e.target.value))}
                  className="w-full text-xs font-bold p-3 bg-zinc-50 border border-zinc-300 rounded-2xl focus:bg-white focus:border-emerald-600 focus:outline-hidden"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-800 mb-1">
                  Monto Mínimo de Retiro Venezuela (USD) *
                </label>
                <input
                  type="number"
                  min={5}
                  step={1}
                  value={adminMinWithdrawalUSD}
                  onChange={(e) => setAdminMinWithdrawalUSD(Number(e.target.value))}
                  className="w-full text-xs font-bold p-3 bg-zinc-50 border border-zinc-300 rounded-2xl focus:bg-white focus:border-emerald-600 focus:outline-hidden"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-800 mb-1">
                Días de Liquidación / Cortes de Pago *
              </label>
              <input
                type="text"
                value={adminPayoutDays}
                onChange={(e) => setAdminPayoutDays(e.target.value)}
                placeholder="Ej: Martes y Viernes (Corte automático contraentrega)"
                className="w-full text-xs font-semibold p-3 bg-zinc-50 border border-zinc-300 rounded-2xl focus:bg-white focus:border-emerald-600 focus:outline-hidden"
                required
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="px-6 py-3.5 bg-zinc-900 hover:bg-zinc-800 text-white font-extrabold text-xs rounded-2xl shadow-md transition-all cursor-pointer flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Guardar Parámetros de Comisión</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
