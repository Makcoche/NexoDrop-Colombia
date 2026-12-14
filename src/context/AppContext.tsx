import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  UserProfile,
  UserRole,
  Product,
  Supplier,
  Order,
  SavedProduct,
  Incident,
  OrderHistoryItem,
  OrderStatus,
  CountryCode,
  SellerStore,
  ProductLandingConfig,
  StoreProductItem,
  PayoutAccount,
  PlatformSplitConfig,
  WithdrawalRequest,
  PayoutMethod,
} from '../types';
import {
  INITIAL_PRODUCTS,
  INITIAL_SUPPLIERS,
  INITIAL_ORDERS,
  INITIAL_INCIDENTS,
  INITIAL_STORES,
  INITIAL_STORE_PRODUCTS,
  INITIAL_PAYOUT_ACCOUNTS,
  INITIAL_PLATFORM_SPLIT_CONFIG,
  INITIAL_WITHDRAWAL_REQUESTS,
} from '../data/initialData';
import { auth, googleProvider, testConnection, handleFirestoreError, OperationType, db } from '../lib/firebase';
import { onAuthStateChanged, signInWithPopup, signOut as fbSignOut, User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  writeBatch,
} from 'firebase/firestore';

interface AppContextType {
  currentUser: UserProfile | null;
  fbUser: FirebaseUser | null;
  currentRole: UserRole;
  setCurrentRole: (role: UserRole) => void;
  currentCountry: CountryCode;
  setCurrentCountry: (c: CountryCode) => void;
  products: Product[];
  suppliers: Supplier[];
  orders: Order[];
  savedProducts: SavedProduct[];
  incidents: Incident[];
  orderHistory: Record<string, OrderHistoryItem[]>;
  stores: SellerStore[];
  storeProducts: StoreProductItem[];
  payoutAccounts: PayoutAccount[];
  platformSplitConfig: PlatformSplitConfig;
  withdrawalRequests: WithdrawalRequest[];
  isLoading: boolean;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  selectDemoUser: (role: UserRole) => void;
  selectDemoAccount: (profile: UserProfile) => void;
  registerNewUser: (data: Partial<UserProfile>) => Promise<void>;
  // Store & Landing methods
  createOrUpdateStore: (storeData: Partial<SellerStore> & { nombre_tienda: string; pais: CountryCode }) => Promise<string>;
  createOwnProductForStore: (data: {
    tiendaId: string;
    nombre: string;
    categoria: string;
    descripcion: string;
    costoBase: number;
    precioVenta: number;
    stock: number;
    variantes: string[];
    imagenes: string[];
    garantiaMeses: number;
    tiempoDespacho: string;
    condicionesGarantia?: string;
  }) => Promise<{ productId: string; storeProductId: string }>;
  addProductToStore: (
    productId: string,
    tiendaId: string,
    precioVenta: number,
    tituloPersonalizado?: string,
    customLanding?: Partial<ProductLandingConfig>
  ) => Promise<string>;
  updateStoreProduct: (storeProductId: string, updates: Partial<StoreProductItem>) => Promise<void>;
  removeStoreProduct: (storeProductId: string) => Promise<void>;
  getSellerStore: (vendedorId?: string) => SellerStore | undefined;
  getStoreProducts: (tiendaId: string) => StoreProductItem[];
  // Payout and Financial Split methods
  savePayoutAccount: (
    accountData: Partial<PayoutAccount> & {
      metodo: PayoutMethod;
      numero_cuenta: string;
      titular_nombre: string;
      numero_documento: string;
    }
  ) => Promise<void>;
  getPayoutAccount: (userId?: string) => PayoutAccount | undefined;
  updatePlatformSplitConfig: (updates: Partial<PlatformSplitConfig>) => Promise<void>;
  createWithdrawalRequest: (monto: number, moneda: 'COP' | 'USD') => Promise<string>;
  updateWithdrawalRequestStatus: (
    requestId: string,
    estado: WithdrawalRequest['estado'],
    notaAdmin?: string,
    comprobanteUrl?: string
  ) => Promise<void>;
  getUserAvailableBalance: (userId?: string) => {
    saldoDisponible: number;
    saldoEnTransito: number;
    totalGenerado: number;
  };
  // Mutations
  saveProductForSeller: (productId: string, precioVenta: number, notas?: string) => Promise<void>;
  removeSavedProduct: (savedId: string) => Promise<void>;
  createOrder: (orderData: Omit<Order, 'id' | 'numero_orden' | 'fecha_creacion' | 'fecha_actualizacion'>) => Promise<string>;
  updateOrderStatus: (
    orderId: string,
    nuevoEstado: OrderStatus,
    nota?: string,
    shippingData?: { transportadora?: string; numero_guia?: string; url_seguimiento?: string; costo_envio?: number }
  ) => Promise<void>;
  addProduct: (product: Omit<Product, 'id' | 'fecha_creacion' | 'ultima_actualizacion_inventario'>) => Promise<void>;
  updateProduct: (id: string, updates: Partial<Product>) => Promise<void>;
  addSupplier: (supplier: Omit<Supplier, 'id' | 'fecha_creacion'>) => Promise<void>;
  addIncident: (orderId: string, numeroOrden: string, tipo: Incident['tipo'], descripcion: string) => Promise<void>;
  resolveIncident: (incidentId: string, solucion: string) => Promise<void>;
  calculateMargin: (
    precioVenta: number,
    costoProducto: number,
    costoEnvio?: number | null,
    country?: CountryCode
  ) => {
    comisionPlataforma: number;
    envio: number;
    envioPendiente: boolean;
    gananciaEstimada: number;
    margenPorcentaje: number;
  };
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('nexodrop_active_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return null;
  });
  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    const saved = localStorage.getItem('nexodrop_active_user');
    if (saved) {
      try {
        const u = JSON.parse(saved);
        return u.rol || 'vendedor';
      } catch {
        return 'vendedor';
      }
    }
    return 'vendedor';
  });
  const [currentCountry, setCurrentCountryState] = useState<CountryCode>(() => {
    const saved = localStorage.getItem('nexodrop_country');
    return (saved === 'VE' || saved === 'CO') ? saved : 'CO';
  });

  const setCurrentCountry = (c: CountryCode) => {
    setCurrentCountryState(c);
    localStorage.setItem('nexodrop_country', c);
  };
  const [products, setProducts] = useState<Product[]>(() => {
    const saved = localStorage.getItem('nexodrop_products');
    return saved ? JSON.parse(saved) : INITIAL_PRODUCTS;
  });

  const [suppliers, setSuppliers] = useState<Supplier[]>(() => {
    const saved = localStorage.getItem('nexodrop_suppliers');
    return saved ? JSON.parse(saved) : INITIAL_SUPPLIERS;
  });

  const [orders, setOrders] = useState<Order[]>(() => {
    const saved = localStorage.getItem('nexodrop_orders');
    return saved ? JSON.parse(saved) : INITIAL_ORDERS;
  });

  const [savedProducts, setSavedProducts] = useState<SavedProduct[]>(() => {
    const saved = localStorage.getItem('nexodrop_saved_products');
    return saved
      ? JSON.parse(saved)
      : [
          {
            id: 'saved-001',
            vendedor_id: 'seller-demo-01',
            producto_id: 'prod-001',
            precio_venta: 79900,
            margen_estimado: 23405,
            notas: 'Margen excelente para pauta en Facebook y TikTok.',
            fecha_guardado: '2026-10-12T10:00:00Z',
          },
          {
            id: 'saved-002',
            vendedor_id: 'seller-demo-01',
            producto_id: 'prod-004',
            precio_venta: 59900,
            margen_estimado: 20905,
            notas: 'Gran volumen en mujeres 25-45 años.',
            fecha_guardado: '2026-10-13T14:20:00Z',
          },
        ];
  });

  const [incidents, setIncidents] = useState<Incident[]>(() => {
    const saved = localStorage.getItem('nexodrop_incidents');
    return saved ? JSON.parse(saved) : INITIAL_INCIDENTS;
  });

  const [orderHistory, setOrderHistory] = useState<Record<string, OrderHistoryItem[]>>(() => {
    const saved = localStorage.getItem('nexodrop_order_history');
    return saved
      ? JSON.parse(saved)
      : {
          'ord-col-101': [
            {
              id: 'hist-1',
              pedido_id: 'ord-col-101',
              estado_anterior: 'pendiente_confirmacion',
              estado_nuevo: 'confirmado',
              usuario_id: 'seller-demo-01',
              usuario_nombre: 'Carlos Gómez (Vendedor)',
              nota: 'Cliente confirmó compra vía WhatsApp.',
              fecha: '2026-10-13T10:15:00Z',
            },
            {
              id: 'hist-2',
              pedido_id: 'ord-col-101',
              estado_anterior: 'confirmado',
              estado_nuevo: 'en_preparacion',
              usuario_id: 'prov-col-01',
              usuario_nombre: 'TecnoAndina (Proveedor)',
              nota: 'Empaque y verificación de accesorios completada.',
              fecha: '2026-10-13T14:00:00Z',
            },
            {
              id: 'hist-3',
              pedido_id: 'ord-col-101',
              estado_anterior: 'en_preparacion',
              estado_nuevo: 'despachado',
              usuario_id: 'prov-col-01',
              usuario_nombre: 'TecnoAndina (Proveedor)',
              nota: 'Entregado a Coordinadora con guía 71092834510.',
              fecha: '2026-10-14T09:30:00Z',
            },
            {
              id: 'hist-4',
              pedido_id: 'ord-col-101',
              estado_anterior: 'despachado',
              estado_nuevo: 'en_transito',
              usuario_id: 'system',
              usuario_nombre: 'Logística Coordinadora',
              nota: 'Paquete en ruta nacional.',
              fecha: '2026-10-14T14:30:00Z',
            },
          ],
        };
  });

  const [stores, setStores] = useState<SellerStore[]>(() => {
    const saved = localStorage.getItem('nexodrop_stores');
    return saved ? JSON.parse(saved) : INITIAL_STORES;
  });

  const [storeProducts, setStoreProducts] = useState<StoreProductItem[]>(() => {
    const saved = localStorage.getItem('nexodrop_store_products');
    return saved ? JSON.parse(saved) : INITIAL_STORE_PRODUCTS;
  });

  const [payoutAccounts, setPayoutAccounts] = useState<PayoutAccount[]>(() => {
    const saved = localStorage.getItem('nexodrop_payout_accounts');
    return saved ? JSON.parse(saved) : INITIAL_PAYOUT_ACCOUNTS;
  });

  const [platformSplitConfig, setPlatformSplitConfig] = useState<PlatformSplitConfig>(() => {
    const saved = localStorage.getItem('nexodrop_platform_split_config');
    return saved ? JSON.parse(saved) : INITIAL_PLATFORM_SPLIT_CONFIG;
  });

  const [withdrawalRequests, setWithdrawalRequests] = useState<WithdrawalRequest[]>(() => {
    const saved = localStorage.getItem('nexodrop_withdrawal_requests');
    return saved ? JSON.parse(saved) : INITIAL_WITHDRAWAL_REQUESTS;
  });

  const [isLoading, setIsLoading] = useState(false);

  // Sync to local storage
  useEffect(() => {
    localStorage.setItem('nexodrop_products', JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    localStorage.setItem('nexodrop_suppliers', JSON.stringify(suppliers));
  }, [suppliers]);

  useEffect(() => {
    localStorage.setItem('nexodrop_orders', JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    localStorage.setItem('nexodrop_saved_products', JSON.stringify(savedProducts));
  }, [savedProducts]);

  useEffect(() => {
    localStorage.setItem('nexodrop_incidents', JSON.stringify(incidents));
  }, [incidents]);

  useEffect(() => {
    localStorage.setItem('nexodrop_order_history', JSON.stringify(orderHistory));
  }, [orderHistory]);

  useEffect(() => {
    localStorage.setItem('nexodrop_stores', JSON.stringify(stores));
  }, [stores]);

  useEffect(() => {
    localStorage.setItem('nexodrop_store_products', JSON.stringify(storeProducts));
  }, [storeProducts]);

  useEffect(() => {
    localStorage.setItem('nexodrop_payout_accounts', JSON.stringify(payoutAccounts));
  }, [payoutAccounts]);

  useEffect(() => {
    localStorage.setItem('nexodrop_platform_split_config', JSON.stringify(platformSplitConfig));
  }, [platformSplitConfig]);

  useEffect(() => {
    localStorage.setItem('nexodrop_withdrawal_requests', JSON.stringify(withdrawalRequests));
  }, [withdrawalRequests]);

  // Sync currentUser to local storage
  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('nexodrop_active_user', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('nexodrop_active_user');
    }
  }, [currentUser]);

  const logFsError = (err: unknown, op: OperationType, path: string) => {
    try {
      handleFirestoreError(err, op, path);
    } catch {
      // Structured diagnostic already emitted by handleFirestoreError
    }
  };

  const mergeById = <T extends { id: string }>(remote: T[], local: T[]): T[] => {
    const map = new Map<string, T>();
    local.forEach((item) => map.set(item.id, item));
    remote.forEach((item) => map.set(item.id, item));
    return Array.from(map.values());
  };

  const hydrateFromFirestore = async (uid: string, role: UserRole, isSuperAdmin: boolean) => {
    const isAdminOrSuper = isSuperAdmin || role === 'admin';
    const isSupportOrAdmin = isAdminOrSuper || role === 'soporte';

    try {
      // 1. Platform split config
      try {
        const splitSnap = await getDoc(doc(db, 'system_config', 'platform_split'));
        if (splitSnap.exists()) {
          setPlatformSplitConfig(splitSnap.data() as PlatformSplitConfig);
        } else if (isAdminOrSuper) {
          await setDoc(doc(db, 'system_config', 'platform_split'), INITIAL_PLATFORM_SPLIT_CONFIG);
        }
      } catch (e) {
        logFsError(e, OperationType.GET, 'system_config/platform_split');
      }

      // 2. Suppliers
      try {
        const supSnap = await getDocs(query(collection(db, 'suppliers'), limit(100)));
        if (!supSnap.empty) {
          const remoteSuppliers = supSnap.docs.map((d) => d.data() as Supplier);
          setSuppliers(remoteSuppliers);
        } else if (isAdminOrSuper) {
          const batch = writeBatch(db);
          INITIAL_SUPPLIERS.forEach((s) => batch.set(doc(db, 'suppliers', s.id), s));
          await batch.commit();
        }
      } catch (e) {
        logFsError(e, OperationType.LIST, 'suppliers');
      }

      // 3. Products
      try {
        const prodSnap = await getDocs(query(collection(db, 'products'), limit(150)));
        if (!prodSnap.empty) {
          const remoteProducts = prodSnap.docs.map((d) => d.data() as Product);
          setProducts(remoteProducts);
        } else if (isAdminOrSuper) {
          const batch = writeBatch(db);
          INITIAL_PRODUCTS.forEach((p) => batch.set(doc(db, 'products', p.id), p));
          await batch.commit();
        }
      } catch (e) {
        logFsError(e, OperationType.LIST, 'products');
      }

      // 4. Stores
      try {
        const storeSnap = await getDocs(query(collection(db, 'stores'), limit(100)));
        if (!storeSnap.empty) {
          const remoteStores = storeSnap.docs.map((d) => d.data() as SellerStore);
          setStores(remoteStores);
        } else if (isAdminOrSuper) {
          const batch = writeBatch(db);
          INITIAL_STORES.forEach((st) => batch.set(doc(db, 'stores', st.id), st));
          await batch.commit();
        }
      } catch (e) {
        logFsError(e, OperationType.LIST, 'stores');
      }

      // 5. Store Products
      try {
        const spSnap = await getDocs(query(collection(db, 'store_products'), limit(150)));
        if (!spSnap.empty) {
          const remoteSp = spSnap.docs.map((d) => d.data() as StoreProductItem);
          setStoreProducts(remoteSp);
        } else if (isAdminOrSuper) {
          const batch = writeBatch(db);
          INITIAL_STORE_PRODUCTS.forEach((sp) => batch.set(doc(db, 'store_products', sp.id), sp));
          await batch.commit();
        }
      } catch (e) {
        logFsError(e, OperationType.LIST, 'store_products');
      }

      // 6. Saved Products (owner or admin)
      try {
        const savedQ = isAdminOrSuper
          ? query(collection(db, 'saved_products'), limit(150))
          : query(collection(db, 'saved_products'), where('vendedor_id', '==', uid), limit(150));
        const savedSnap = await getDocs(savedQ);
        if (!savedSnap.empty) {
          const remoteSaved = savedSnap.docs.map((d) => d.data() as SavedProduct);
          setSavedProducts((prev) => mergeById(remoteSaved, prev));
        }
      } catch (e) {
        logFsError(e, OperationType.LIST, 'saved_products');
      }

      // 7. Orders (role-scoped)
      try {
        const ordersQ = isSupportOrAdmin
          ? query(collection(db, 'orders'), limit(150))
          : role === 'proveedor'
          ? query(collection(db, 'orders'), where('proveedor_id', '==', uid), limit(150))
          : query(collection(db, 'orders'), where('vendedor_id', '==', uid), limit(150));
        const ordersSnap = await getDocs(ordersQ);
        if (!ordersSnap.empty) {
          const remoteOrders = ordersSnap.docs.map((d) => d.data() as Order);
          setOrders((prev) => mergeById(remoteOrders, prev));

          // Hydrate history for recent orders
          const historyMap: Record<string, OrderHistoryItem[]> = {};
          await Promise.all(
            remoteOrders.slice(0, 15).map(async (ord) => {
              try {
                const hSnap = await getDocs(query(collection(db, 'orders', ord.id, 'history'), limit(25)));
                if (!hSnap.empty) {
                  historyMap[ord.id] = hSnap.docs.map((d) => d.data() as OrderHistoryItem);
                }
              } catch {
                // Skip if unavailable
              }
            })
          );
          if (Object.keys(historyMap).length > 0) {
            setOrderHistory((prev) => ({ ...prev, ...historyMap }));
          }
        } else if (isAdminOrSuper) {
          const batch = writeBatch(db);
          INITIAL_ORDERS.forEach((o) => batch.set(doc(db, 'orders', o.id), o));
          await batch.commit();
        }
      } catch (e) {
        logFsError(e, OperationType.LIST, 'orders');
      }

      // 8. Incidents
      try {
        const incSnap = await getDocs(query(collection(db, 'incidents'), limit(100)));
        if (!incSnap.empty) {
          const remoteInc = incSnap.docs.map((d) => d.data() as Incident);
          setIncidents(remoteInc);
        } else if (isAdminOrSuper) {
          const batch = writeBatch(db);
          INITIAL_INCIDENTS.forEach((inc) => batch.set(doc(db, 'incidents', inc.id), inc));
          await batch.commit();
        }
      } catch (e) {
        logFsError(e, OperationType.LIST, 'incidents');
      }

      // 9. Payout Accounts (owner or admin)
      try {
        const payoutQ = isAdminOrSuper
          ? query(collection(db, 'payout_accounts'), limit(100))
          : query(collection(db, 'payout_accounts'), where('user_id', '==', uid), limit(20));
        const payoutSnap = await getDocs(payoutQ);
        if (!payoutSnap.empty) {
          const remoteAccs = payoutSnap.docs.map((d) => d.data() as PayoutAccount);
          setPayoutAccounts((prev) => mergeById(remoteAccs, prev));
        } else if (isAdminOrSuper) {
          const batch = writeBatch(db);
          INITIAL_PAYOUT_ACCOUNTS.forEach((pa) => batch.set(doc(db, 'payout_accounts', pa.id), pa));
          await batch.commit();
        }
      } catch (e) {
        logFsError(e, OperationType.LIST, 'payout_accounts');
      }

      // 10. Withdrawal Requests (owner or admin)
      try {
        const wrQ = isAdminOrSuper
          ? query(collection(db, 'withdrawal_requests'), limit(100))
          : query(collection(db, 'withdrawal_requests'), where('user_id', '==', uid), limit(50));
        const wrSnap = await getDocs(wrQ);
        if (!wrSnap.empty) {
          const remoteWr = wrSnap.docs.map((d) => d.data() as WithdrawalRequest);
          setWithdrawalRequests((prev) => mergeById(remoteWr, prev));
        } else if (isAdminOrSuper) {
          const batch = writeBatch(db);
          INITIAL_WITHDRAWAL_REQUESTS.forEach((wr) => batch.set(doc(db, 'withdrawal_requests', wr.id), wr));
          await batch.commit();
        }
      } catch (e) {
        logFsError(e, OperationType.LIST, 'withdrawal_requests');
      }
    } catch (err) {
      logFsError(err, OperationType.GET, 'firestore_hydration');
    }
  };

  // Test Firebase connection and hydrate on auth state change
  useEffect(() => {
    testConnection();

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      if (user) {
        const isSuperAdmin =
          user.email === 'josegregoriourdanetaguadama@gmail.com' && user.emailVerified;
        let effectiveRole: UserRole = isSuperAdmin
          ? 'admin'
          : currentRole === 'proveedor'
          ? 'proveedor'
          : 'vendedor';

        try {
          const userRef = doc(db, 'users', user.uid);
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            const profileData = userSnap.data() as UserProfile;
            effectiveRole = isSuperAdmin ? 'admin' : profileData.rol || 'vendedor';
            const mergedProfile: UserProfile = {
              ...profileData,
              id: user.uid,
              rol: effectiveRole,
            };
            setCurrentUser(mergedProfile);
            setCurrentRole(effectiveRole);
            if (mergedProfile.pais) {
              setCurrentCountry(mergedProfile.pais);
            }
          } else {
            const newProfile: UserProfile = {
              id: user.uid,
              nombre: user.displayName || 'Usuario Google',
              correo: user.email || '',
              rol: effectiveRole,
              pais: currentCountry,
              nombre_negocio: 'Comercio Digital',
              ciudad: currentCountry === 'VE' ? 'Caracas' : 'Bogotá D.C.',
              estado: 'activo',
              fecha_creacion: new Date().toISOString(),
            };
            await setDoc(userRef, newProfile, { merge: true });
            setCurrentUser(newProfile);
            setCurrentRole(effectiveRole);
          }
        } catch (e) {
          logFsError(e, OperationType.GET, `users/${user.uid}`);
        }

        await hydrateFromFirestore(user.uid, effectiveRole, isSuperAdmin);
      }
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loginWithGoogle = async () => {
    setIsLoading(true);
    try {
      const res = await signInWithPopup(auth, googleProvider);
      const user = res.user;
      const isSuperAdmin =
        user.email === 'josegregoriourdanetaguadama@gmail.com' && user.emailVerified;
      const role: UserRole = isSuperAdmin
        ? 'admin'
        : currentRole === 'proveedor'
        ? 'proveedor'
        : 'vendedor';

      const userRef = doc(db, 'users', user.uid);
      let profile: UserProfile = {
        id: user.uid,
        nombre: user.displayName || 'Usuario Google',
        correo: user.email || '',
        rol: role,
        pais: currentCountry,
        nombre_negocio: 'Comercio Digital',
        ciudad: currentCountry === 'VE' ? 'Caracas' : 'Bogotá D.C.',
        estado: 'activo',
        fecha_creacion: new Date().toISOString(),
      };

      try {
        const existingSnap = await getDoc(userRef);
        if (existingSnap.exists()) {
          const existing = existingSnap.data() as UserProfile;
          profile = {
            ...existing,
            id: user.uid,
            nombre: user.displayName || existing.nombre,
            correo: user.email || existing.correo,
            rol: isSuperAdmin ? 'admin' : existing.rol || role,
          };
        }
        await setDoc(userRef, profile, { merge: true });
      } catch (e) {
        logFsError(e, OperationType.WRITE, `users/${user.uid}`);
      }

      setCurrentUser(profile);
      setCurrentRole(profile.rol);
      if (profile.pais) setCurrentCountry(profile.pais);

      await hydrateFromFirestore(user.uid, profile.rol, isSuperAdmin);
    } catch (error) {
      console.error('Error signing in with Google:', error);
      alert('No se pudo completar el inicio de sesión con Google. Puedes usar el selector de roles de demostración.');
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      await fbSignOut(auth);
    } catch (e) {
      console.warn('Error signing out of Firebase:', e);
    }
    setFbUser(null);
    setCurrentUser(null);
    localStorage.removeItem('nexodrop_active_user');
  };

  const selectDemoAccount = (profile: UserProfile) => {
    setCurrentUser(profile);
    setCurrentRole(profile.rol);
    if (profile.pais) {
      setCurrentCountry(profile.pais);
    }
    localStorage.setItem('nexodrop_active_user', JSON.stringify(profile));
  };

  const selectDemoUser = (role: UserRole) => {
    setCurrentRole(role);
    if (role === 'admin') {
      selectDemoAccount({
        id: 'admin-01',
        nombre: 'Admin Principal (José G.)',
        correo: 'josegregoriourdanetaguadama@gmail.com',
        telefono: currentCountry === 'VE' ? '+58 412 111 2233' : '+57 310 111 2233',
        rol: 'admin',
        pais: currentCountry,
        nombre_negocio: 'NexoDrop Andina HQ',
        ciudad: currentCountry === 'VE' ? 'Caracas' : 'Bogotá D.C.',
        estado: 'activo',
        fecha_creacion: '2025-01-01T00:00:00Z',
      });
    } else if (role === 'vendedor') {
      if (currentCountry === 'VE') {
        selectDemoAccount({
          id: 'seller-ven-01',
          nombre: 'María Gómez (Vendedora VE)',
          correo: 'maria.gomez@tiendaven.com',
          telefono: '+58 414 123 4567',
          rol: 'vendedor',
          pais: 'VE',
          nombre_negocio: 'Caracas Express VIP',
          ciudad: 'Caracas (Chacao)',
          estado: 'activo',
          fecha_creacion: '2025-01-15T00:00:00Z',
        });
      } else {
        selectDemoAccount({
          id: 'seller-demo-01',
          nombre: 'Carlos Gómez (Vendedor)',
          correo: 'carlos.gomez@vendedorcolombia.co',
          telefono: '+57 310 987 6543',
          rol: 'vendedor',
          pais: 'CO',
          nombre_negocio: 'Comercializadora El Triunfo',
          ciudad: 'Bogotá D.C.',
          estado: 'activo',
          fecha_creacion: '2025-01-15T00:00:00Z',
        });
      }
    } else if (role === 'proveedor') {
      if (currentCountry === 'VE') {
        selectDemoAccount({
          id: 'prov-ven-01',
          nombre: 'Alejandro Ávila (Proveedor VE)',
          correo: 'distribucion@avila.com.ve',
          telefono: '+58 412 890 1234',
          rol: 'proveedor',
          pais: 'VE',
          nombre_negocio: 'Mayorista El Ávila C.A.',
          ciudad: 'Caracas (La Yaguara)',
          estado: 'activo',
          fecha_creacion: '2025-01-20T08:00:00Z',
        });
      } else {
        selectDemoAccount({
          id: 'prov-col-01',
          nombre: 'Carlos Mario Henao (Proveedor)',
          correo: 'ventas@tecnoandina.co',
          telefono: '+57 312 458 9201',
          rol: 'proveedor',
          pais: 'CO',
          nombre_negocio: 'TecnoAndina Mayorista SAS',
          ciudad: 'Bogotá D.C.',
          estado: 'activo',
          fecha_creacion: '2025-01-10T08:00:00Z',
        });
      }
    } else {
      selectDemoAccount({
        id: 'support-01',
        nombre: 'Valeria Cárdenas (Soporte)',
        correo: 'soporte@nexodrop.co',
        telefono: currentCountry === 'VE' ? '+58 424 444 5566' : '+57 301 444 5566',
        rol: 'soporte',
        pais: currentCountry,
        nombre_negocio: 'Mesa de Ayuda NexoDrop',
        ciudad: currentCountry === 'VE' ? 'Caracas' : 'Medellín',
        estado: 'activo',
        fecha_creacion: '2025-01-20T00:00:00Z',
      });
    }
  };

  const registerNewUser = async (data: Partial<UserProfile>) => {
    const uid = fbUser?.uid || data.id || `user-${Date.now().toString().slice(-6)}`;
    const now = new Date().toISOString();
    const pais: CountryCode = data.pais || currentCountry;
    const profile: UserProfile = {
      id: uid,
      nombre: data.nombre || 'Nuevo Usuario',
      correo: data.correo || fbUser?.email || '',
      telefono: data.telefono || '',
      rol: data.rol || 'vendedor',
      pais,
      documento_identidad: data.documento_identidad || '',
      nombre_negocio: data.nombre_negocio || 'Mi Negocio Dropshipping',
      ciudad: data.ciudad || (pais === 'VE' ? 'Caracas' : 'Bogotá D.C.'),
      estado: 'activo',
      fecha_creacion: now,
    };

    if (data.rol === 'proveedor') {
      const newSup: Supplier = {
        id: uid,
        nombre_comercial: data.nombre_negocio || data.nombre || 'Mayorista',
        contacto: data.nombre || '',
        correo: profile.correo,
        telefono: data.telefono || '',
        ciudad: data.ciudad || (pais === 'VE' ? 'Caracas' : 'Bogotá D.C.'),
        pais,
        tiempo_despacho_horas: 24,
        calificacion: 5.0,
        estado: 'activo',
        productos_activos_count: 0,
        fecha_creacion: now,
      };
      setSuppliers((prev) => [newSup, ...prev.filter((s) => s.id !== uid)]);
      if (fbUser) {
        try {
          await setDoc(doc(db, 'suppliers', uid), newSup, { merge: true });
        } catch (e) {
          logFsError(e, OperationType.WRITE, `suppliers/${uid}`);
        }
      }
    }

    setCurrentUser(profile);
    setCurrentRole(profile.rol);
    setCurrentCountry(pais);
    localStorage.setItem('nexodrop_active_user', JSON.stringify(profile));

    if (fbUser) {
      try {
        await setDoc(doc(db, 'users', uid), profile, { merge: true });
      } catch (e) {
        logFsError(e, OperationType.WRITE, `users/${uid}`);
      }
    }
  };

  // Helper calculating orientative margin per formula:
  // Ganancia estimada = precio de venta - costo del producto - envío - comisión
  const calculateMargin = (
    precioVenta: number,
    costoProducto: number,
    costoEnvio?: number | null,
    country?: CountryCode
  ) => {
    const targetCountry = country || currentCountry;
    const feePct = platformSplitConfig?.comision_plataforma_porcentaje ?? 5;
    const rawCommission = precioVenta * (feePct / 100);
    const comisionPlataforma =
      targetCountry === 'VE' ? Math.round(rawCommission * 100) / 100 : Math.round(rawCommission);
    const envioEstimadoFijo =
      targetCountry === 'VE'
        ? platformSplitConfig?.costo_flete_promedio_usd || 5
        : platformSplitConfig?.costo_flete_promedio_cop || 15000;
    const envioPendiente = costoEnvio === null || costoEnvio === undefined;
    const envio = envioPendiente ? envioEstimadoFijo : costoEnvio;
    const rawProfit = precioVenta - costoProducto - envio - comisionPlataforma;
    const gananciaEstimada =
      targetCountry === 'VE' ? Math.round(rawProfit * 100) / 100 : Math.round(rawProfit);
    const margenPorcentaje = precioVenta > 0 ? Math.round((gananciaEstimada / precioVenta) * 100) : 0;

    return {
      comisionPlataforma,
      envio,
      envioPendiente,
      gananciaEstimada,
      margenPorcentaje,
    };
  };

  const saveProductForSeller = async (productId: string, precioVenta: number, notas?: string) => {
    const product = products.find((p) => p.id === productId);
    if (!product || !currentUser) return;

    const productCountry: CountryCode = product.pais || currentCountry;
    const marginCalc = calculateMargin(precioVenta, product.costo_proveedor, undefined, productCountry);
    const ownerId = fbUser?.uid || currentUser.id;
    const newSaved: SavedProduct = {
      id: `saved-${Date.now()}`,
      vendedor_id: ownerId,
      producto_id: productId,
      pais: productCountry,
      precio_venta: precioVenta,
      margen_estimado: marginCalc.gananciaEstimada,
      notas: notas || '',
      fecha_guardado: new Date().toISOString(),
    };

    setSavedProducts((prev) => [newSaved, ...prev.filter((s) => s.producto_id !== productId)]);

    if (fbUser) {
      try {
        await setDoc(doc(db, 'saved_products', newSaved.id), newSaved);
      } catch (err) {
        logFsError(err, OperationType.CREATE, `saved_products/${newSaved.id}`);
      }
    }
  };

  const removeSavedProduct = async (savedId: string) => {
    setSavedProducts((prev) => prev.filter((s) => s.id !== savedId));

    if (fbUser) {
      try {
        await deleteDoc(doc(db, 'saved_products', savedId));
      } catch (err) {
        logFsError(err, OperationType.DELETE, `saved_products/${savedId}`);
      }
    }
  };

  const createOrder = async (
    orderData: Omit<Order, 'id' | 'numero_orden' | 'fecha_creacion' | 'fecha_actualizacion'>
  ): Promise<string> => {
    const orderCountry: CountryCode = orderData.pais || currentCountry;
    const prefix = orderCountry === 'VE' ? 'ord-ven' : 'ord-col';
    const newId = `${prefix}-${Date.now().toString().slice(-6)}`;
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const numeroOrden = orderCountry === 'VE' ? `ND-VE-${randomNum}` : `ND-${randomNum}`;
    const now = new Date().toISOString();

    const fullOrder: Order = {
      ...orderData,
      id: newId,
      numero_orden: numeroOrden,
      pais: orderCountry,
      moneda: orderData.moneda || (orderCountry === 'VE' ? 'USD' : 'COP'),
      vendedor_id: orderData.vendedor_id || fbUser?.uid || currentUser?.id || 'seller-demo-01',
      fecha_creacion: now,
      fecha_actualizacion: now,
    };

    setOrders((prev) => [fullOrder, ...prev]);

    const initialHistItem: OrderHistoryItem = {
      id: `hist-${Date.now()}`,
      pedido_id: newId,
      estado_anterior: 'ninguno',
      estado_nuevo: fullOrder.estado,
      usuario_id: fbUser?.uid || currentUser?.id || 'vendedor',
      usuario_nombre: currentUser?.nombre || 'Vendedor',
      nota: 'Pedido registrado en plataforma NexoDrop.',
      fecha: now,
    };

    setOrderHistory((prev) => ({
      ...prev,
      [newId]: [initialHistItem],
    }));

    if (fbUser) {
      try {
        await setDoc(doc(db, 'orders', newId), fullOrder);
        await setDoc(doc(db, 'orders', newId, 'history', initialHistItem.id), initialHistItem);
      } catch (err) {
        logFsError(err, OperationType.CREATE, `orders/${newId}`);
      }
    }

    return newId;
  };

  const updateOrderStatus = async (
    orderId: string,
    nuevoEstado: OrderStatus,
    nota?: string,
    shippingData?: { transportadora?: string; numero_guia?: string; url_seguimiento?: string; costo_envio?: number }
  ) => {
    const orderIndex = orders.findIndex((o) => o.id === orderId);
    if (orderIndex === -1) return;

    const existingOrder = orders[orderIndex];
    const prevStatus = existingOrder.estado;
    const now = new Date().toISOString();

    let updatedShipping = {};
    if (shippingData) {
      updatedShipping = {
        transportadora: shippingData.transportadora ?? existingOrder.transportadora,
        numero_guia: shippingData.numero_guia ?? existingOrder.numero_guia,
        url_seguimiento: shippingData.url_seguimiento ?? existingOrder.url_seguimiento,
        costo_envio: shippingData.costo_envio !== undefined ? shippingData.costo_envio : existingOrder.costo_envio,
        costo_envio_confirmado:
          shippingData.costo_envio !== undefined ? true : existingOrder.costo_envio_confirmado,
      };
    }

    const updatedOrder: Order = {
      ...existingOrder,
      ...updatedShipping,
      estado: nuevoEstado,
      fecha_actualizacion: now,
    };

    if (shippingData?.costo_envio !== undefined) {
      const orderCountry: CountryCode =
        updatedOrder.pais || (updatedOrder.moneda === 'USD' ? 'VE' : 'CO');
      const calc = calculateMargin(
        updatedOrder.precio_cobrado,
        updatedOrder.costo_producto,
        shippingData.costo_envio,
        orderCountry
      );
      updatedOrder.ganancia_estimada = calc.gananciaEstimada;
      updatedOrder.comision_plataforma = calc.comisionPlataforma;
    }

    setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));

    const histItem: OrderHistoryItem = {
      id: `hist-${Date.now()}`,
      pedido_id: orderId,
      estado_anterior: prevStatus,
      estado_nuevo: nuevoEstado,
      usuario_id: fbUser?.uid || currentUser?.id || 'sistema',
      usuario_nombre: currentUser?.nombre || 'Usuario',
      nota: nota || `Cambio de estado a ${nuevoEstado.replace('_', ' ')}.`,
      fecha: now,
    };

    setOrderHistory((prev) => ({
      ...prev,
      [orderId]: [histItem, ...(prev[orderId] || [])],
    }));

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          ...updatedOrder,
        });
        await setDoc(doc(db, 'orders', orderId, 'history', histItem.id), histItem);
      } catch (err) {
        logFsError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    }
  };

  const addProduct = async (productData: Omit<Product, 'id' | 'fecha_creacion' | 'ultima_actualizacion_inventario'>) => {
    const prodCountry: CountryCode = productData.pais || currentCountry;
    const newId = `prod-${prodCountry.toLowerCase()}-${Date.now().toString().slice(-6)}`;
    const now = new Date().toISOString();
    const newProduct: Product = {
      ...productData,
      id: newId,
      pais: prodCountry,
      moneda: productData.moneda || (prodCountry === 'VE' ? 'USD' : 'COP'),
      fecha_creacion: now,
      ultima_actualizacion_inventario: now,
    };

    setProducts((prev) => [newProduct, ...prev]);

    if (fbUser) {
      try {
        await setDoc(doc(db, 'products', newId), newProduct);
      } catch (err) {
        logFsError(err, OperationType.CREATE, `products/${newId}`);
      }
    }
  };

  const updateProduct = async (id: string, updates: Partial<Product>) => {
    const now = new Date().toISOString();
    const enrichedUpdates = {
      ...updates,
      ...(updates.inventario_disponible !== undefined ? { ultima_actualizacion_inventario: now } : {}),
    };
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...enrichedUpdates } : p))
    );

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'products', id), enrichedUpdates);
      } catch (err) {
        logFsError(err, OperationType.UPDATE, `products/${id}`);
      }
    }
  };

  const addSupplier = async (supplierData: Omit<Supplier, 'id' | 'fecha_creacion'>) => {
    const supCountry: CountryCode = supplierData.pais || currentCountry;
    const prefix = supCountry === 'VE' ? 'prov-ven' : 'prov-col';
    const newId = `${prefix}-${Date.now().toString().slice(-6)}`;
    const newSupplier: Supplier = {
      ...supplierData,
      id: newId,
      pais: supCountry,
      fecha_creacion: new Date().toISOString(),
    };

    setSuppliers((prev) => [newSupplier, ...prev]);

    if (fbUser) {
      try {
        await setDoc(doc(db, 'suppliers', newId), newSupplier);
      } catch (err) {
        logFsError(err, OperationType.CREATE, `suppliers/${newId}`);
      }
    }
  };

  const addIncident = async (
    pedidoId: string,
    numeroOrden: string,
    tipo: Incident['tipo'],
    descripcion: string
  ) => {
    const newInc: Incident = {
      id: `inc-${Date.now().toString().slice(-6)}`,
      pedido_id: pedidoId,
      numero_orden: numeroOrden,
      tipo,
      descripcion,
      estado: 'abierta',
      reportado_por: currentUser?.nombre || 'Operador',
      fecha_creacion: new Date().toISOString(),
    };

    setIncidents((prev) => [newInc, ...prev]);

    await updateOrderStatus(
      pedidoId,
      'novedad',
      `Novedad registrada: ${descripcion}`
    );

    if (fbUser) {
      try {
        await setDoc(doc(db, 'incidents', newInc.id), newInc);
      } catch (err) {
        logFsError(err, OperationType.CREATE, `incidents/${newInc.id}`);
      }
    }
  };

  const resolveIncident = async (incidentId: string, solucion: string) => {
    const now = new Date().toISOString();
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? {
              ...inc,
              estado: 'resuelta',
              solucion,
              fecha_resolucion: now,
            }
          : inc
      )
    );

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'incidents', incidentId), {
          estado: 'resuelta',
          solucion,
          fecha_resolucion: now,
        });
      } catch (err) {
        logFsError(err, OperationType.UPDATE, `incidents/${incidentId}`);
      }
    }
  };

  const getSellerStore = (vendedorId?: string): SellerStore | undefined => {
    const vId = vendedorId || currentUser?.id;
    if (!vId) return undefined;
    const direct = stores.find((s) => s.vendedor_id === vId);
    if (direct) return direct;
    // Fallback to country demo store only for demo/admin inspection
    const isDemoUser = vId.startsWith('seller-') || vId.startsWith('admin-') || vId.startsWith('support-');
    if (isDemoUser) {
      return currentCountry === 'VE'
        ? stores.find((s) => s.vendedor_id === 'seller-ven-01')
        : stores.find((s) => s.vendedor_id === 'seller-demo-01');
    }
    return undefined;
  };

  const getStoreProducts = (tiendaId: string): StoreProductItem[] => {
    return storeProducts.filter((sp) => sp.tienda_id === tiendaId);
  };

  const createOrUpdateStore = async (
    storeData: Partial<SellerStore> & { nombre_tienda: string; pais: CountryCode }
  ): Promise<string> => {
    const vId = fbUser?.uid || currentUser?.id || 'seller-demo-01';
    const existingIndex = stores.findIndex(
      (s) => (storeData.id && s.id === storeData.id) || s.vendedor_id === vId
    );
    const now = new Date().toISOString();

    const cleanSlug = (storeData.nombre_tienda || 'mi-tienda')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    if (existingIndex !== -1) {
      const updatedStore: SellerStore = {
        ...stores[existingIndex],
        ...storeData,
        moneda: storeData.pais === 'VE' ? 'USD' : 'COP',
        slug: storeData.slug || stores[existingIndex].slug || cleanSlug,
      };
      setStores((prev) => prev.map((s, idx) => (idx === existingIndex ? updatedStore : s)));

      if (fbUser) {
        try {
          await setDoc(doc(db, 'stores', updatedStore.id), updatedStore, { merge: true });
        } catch (e) {
          logFsError(e, OperationType.UPDATE, `stores/${updatedStore.id}`);
        }
      }
      return updatedStore.id;
    } else {
      const newStoreId = `store-${Date.now().toString().slice(-6)}`;
      const newStore: SellerStore = {
        id: newStoreId,
        vendedor_id: vId,
        nombre_tienda: storeData.nombre_tienda,
        slug: cleanSlug,
        slogan: storeData.slogan || 'Tu tienda aliada con entrega garantizada',
        descripcion:
          storeData.descripcion ||
          (storeData.pais === 'VE'
            ? 'Envíos garantizados por MRW, Tealca y Zoom con atención personalizada.'
            : 'Envíos garantizados y pago seguro contraentrega en la puerta de tu casa.'),
        pais: storeData.pais,
        moneda: storeData.pais === 'VE' ? 'USD' : 'COP',
        color_primario: storeData.color_primario || (storeData.pais === 'VE' ? '#2563eb' : '#059669'),
        banner_tipo: storeData.banner_tipo || 'moderno',
        whatsapp_contacto:
          storeData.whatsapp_contacto || (storeData.pais === 'VE' ? '+584121234567' : '+573001234567'),
        instagram_usuario: storeData.instagram_usuario || '',
        tiktok_usuario: storeData.tiktok_usuario || '',
        politica_envio:
          storeData.politica_envio ||
          (storeData.pais === 'VE'
            ? 'Despachos diarios por MRW, Tealca y Grupo Zoom. Delivery en Gran Caracas.'
            : 'Envíos en 24 a 48h con transportadoras aliadas y pago contraentrega.'),
        permite_contraentrega: storeData.permite_contraentrega ?? true,
        activo: true,
        fecha_creacion: now,
      };

      setStores((prev) => [newStore, ...prev]);

      if (fbUser) {
        try {
          await setDoc(doc(db, 'stores', newStore.id), newStore);
        } catch (e) {
          logFsError(e, OperationType.CREATE, `stores/${newStore.id}`);
        }
      }
      return newStore.id;
    }
  };

  const addProductToStore = async (
    productId: string,
    tiendaId: string,
    precioVenta: number,
    tituloPersonalizado?: string,
    customLanding?: Partial<ProductLandingConfig>
  ): Promise<string> => {
    const product = products.find((p) => p.id === productId);
    if (!product) throw new Error('Producto no encontrado');

    const store = stores.find((s) => s.id === tiendaId);
    const marketCountry: CountryCode = store?.pais || product.pais || currentCountry;
    const isVE = marketCountry === 'VE';
    const vId = fbUser?.uid || currentUser?.id || 'seller-demo-01';
    const newId = `sp-${Date.now().toString().slice(-6)}`;
    const now = new Date().toISOString();

    const defaultLanding: ProductLandingConfig = {
      titular_gancho: isVE
        ? `🔥 ¡${product.nombre} Disponible en Venezuela con Envío Express!`
        : `🔥 ¡${product.nombre} Ahora con Descuento y Pago Contraentrega!`,
      subtitulo_gancho: product.descripcion.length > 140 ? product.descripcion.slice(0, 140) + '...' : product.descripcion,
      oferta_etiqueta: isVE
        ? 'DISPONIBLE PARA DESPACHO INMEDIATO • MRW / TEALCA / ZOOM'
        : 'OFERTA POR TIEMPO LIMITADO • ENVÍO CONTRAENTREGA DISPONIBLE',
      precio_antes: isVE ? Math.round(precioVenta * 1.35 * 100) / 100 : Math.round(precioVenta * 1.35),
      beneficios_clave: [
        isVE
          ? 'Pago flexible: Pago Móvil (BCV), Zelle, Binance USDT o efectivo al recibir'
          : 'Pago seguro contraentrega: cancelas únicamente al recibir en tu domicilio',
        `Garantía directa de ${product.garantia_meses} meses con reemplazo asegurado`,
        `Tiempo de entrega estimado: ${product.tiempo_despacho_estimado}`,
        'Soporte y atención personalizada antes y después de tu compra',
      ],
      garantia_texto: product.condiciones_garantia || `Garantía oficial de ${product.garantia_meses} meses respaldada por bodega mayorista.`,
      contador_oferta_activo: true,
      minutos_contador: 30,
      boton_cta_texto: isVE ? '¡QUIERO PEDIRLO AHORA!' : '¡QUIERO PEDIRLO CON PAGO CONTRAENTREGA!',
      faq: [
        {
          pregunta: isVE ? '¿Qué métodos de pago aceptan?' : '¿Cómo funciona el pago contraentrega?',
          respuesta: isVE
            ? 'Aceptamos Pago Móvil tasa BCV, Zelle, Binance Pay USDT y efectivo en entregas locales.'
            : 'Pagas en efectivo al transportador únicamente cuando el paquete esté en tus manos en tu casa u oficina.',
        },
        {
          pregunta: '¿Tienen cobertura nacional?',
          respuesta: isVE
            ? 'Sí, despachamos a toda Venezuela por MRW, Tealca, Grupo Zoom y Domesa.'
            : 'Sí, despachamos a todo el país con transportadoras aliadas oficiales.',
        },
      ],
      testimonios: [
        {
          autor: 'Cliente Verificado',
          calificacion: 5,
          comentario: isVE
            ? 'Llegó rapidísimo por MRW y en excelente estado. 100% recomendados.'
            : 'Llegó en perfecto estado al día siguiente. Pagué contraentrega sin ningún inconveniente.',
          ciudad: isVE ? 'Caracas' : 'Bogotá',
        },
      ],
      ...customLanding,
    };

    const newStoreProduct: StoreProductItem = {
      id: newId,
      tienda_id: tiendaId,
      vendedor_id: vId,
      producto_id: productId,
      titulo_personalizado: tituloPersonalizado || product.nombre,
      precio_venta: precioVenta,
      en_vitrina: true,
      destacado: false,
      fecha_agregado: now,
      landing_config: defaultLanding,
    };

    setStoreProducts((prev) => [
      newStoreProduct,
      ...prev.filter((sp) => !(sp.tienda_id === tiendaId && sp.producto_id === productId)),
    ]);

    if (fbUser) {
      try {
        await setDoc(doc(db, 'store_products', newId), newStoreProduct);
      } catch (e) {
        logFsError(e, OperationType.CREATE, `store_products/${newId}`);
      }
    }

    return newId;
  };

  const updateStoreProduct = async (storeProductId: string, updates: Partial<StoreProductItem>) => {
    setStoreProducts((prev) =>
      prev.map((sp) => (sp.id === storeProductId ? { ...sp, ...updates } : sp))
    );

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'store_products', storeProductId), updates);
      } catch (e) {
        logFsError(e, OperationType.UPDATE, `store_products/${storeProductId}`);
      }
    }
  };

  const createOwnProductForStore = async (data: {
    tiendaId: string;
    nombre: string;
    categoria: string;
    descripcion: string;
    costoBase: number;
    precioVenta: number;
    stock: number;
    variantes: string[];
    imagenes: string[];
    garantiaMeses: number;
    tiempoDespacho: string;
    condicionesGarantia?: string;
  }): Promise<{ productId: string; storeProductId: string }> => {
    const store = stores.find((s) => s.id === data.tiendaId) || getSellerStore();
    const marketCountry: CountryCode = store?.pais || currentCountry;
    const isVE = marketCountry === 'VE';
    const vId = fbUser?.uid || currentUser?.id || store?.vendedor_id || 'seller-demo-01';
    const storeName = store?.nombre_tienda || 'Mi Tienda';
    const newProdId = `prod-propio-${Date.now().toString().slice(-6)}`;
    const now = new Date().toISOString();

    const fallbackImage =
      data.imagenes.length > 0 && data.imagenes[0].trim() !== ''
        ? data.imagenes[0]
        : 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80';

    const cleanImages = data.imagenes.filter((img) => img.trim() !== '');
    if (cleanImages.length === 0) cleanImages.push(fallbackImage);

    const newProduct: Product = {
      id: newProdId,
      proveedor_id: vId,
      proveedor_nombre: `${storeName} (Stock Propio)`,
      pais: marketCountry,
      moneda: isVE ? 'USD' : 'COP',
      nombre: data.nombre,
      descripcion: data.descripcion,
      categoria: data.categoria,
      imagenes: cleanImages,
      costo_proveedor: data.costoBase,
      precio_sugerido: data.precioVenta,
      inventario_disponible: data.stock,
      variantes: data.variantes.length > 0 ? data.variantes : ['Estándar'],
      tiempo_despacho_estimado: data.tiempoDespacho || '24 a 48 horas',
      garantia_meses: data.garantiaMeses || 3,
      condiciones_garantia: data.condicionesGarantia || 'Garantía directa de la tienda por defectos de fábrica.',
      estado: 'activo',
      ultima_actualizacion_inventario: now,
      fecha_creacion: now,
      es_propio: true,
      tienda_id: data.tiendaId,
      vendedor_id: vId,
    };

    setProducts((prev) => [newProduct, ...prev]);

    const newSpId = `sp-${Date.now().toString().slice(-6)}`;
    const defaultLanding: ProductLandingConfig = {
      titular_gancho: isVE
        ? `🔥 ¡${data.nombre} - Exclusivo de Nuestra Tienda en Venezuela!`
        : `🔥 ¡${data.nombre} - Exclusivo de Nuestra Tienda con Pago Contraentrega!`,
      subtitulo_gancho: data.descripcion.length > 140 ? data.descripcion.slice(0, 140) + '...' : data.descripcion,
      oferta_etiqueta: 'PRODUCTO EXCLUSIVO • DESPACHO DIRECTO DE NUESTRO ALMACÉN',
      precio_antes: isVE ? Math.round(data.precioVenta * 1.3 * 100) / 100 : Math.round(data.precioVenta * 1.3),
      beneficios_clave: [
        isVE
          ? 'Pago Móvil BCV, Zelle, Binance USDT o efectivo al recibir'
          : 'Pago seguro contraentrega: cancelas únicamente al recibir en tus manos',
        `Garantía directa de ${data.garantiaMeses || 3} meses respaldada por ${storeName}`,
        `Despacho express: ${data.tiempoDespacho || '24 a 48 horas'} con transportadoras oficiales`,
        'Atención y seguimiento personalizado por WhatsApp antes y después de tu compra',
      ],
      garantia_texto: data.condicionesGarantia || `Garantía oficial de ${data.garantiaMeses || 3} meses de la tienda.`,
      contador_oferta_activo: true,
      minutos_contador: 30,
      boton_cta_texto: isVE ? '¡PEDIR PRODUCTO AHORA!' : '¡QUIERO PEDIRLO CON PAGO CONTRAENTREGA!',
      faq: [
        {
          pregunta: '¿El producto está disponible para entrega inmediata?',
          respuesta: `Sí, contamos con ${data.stock} unidades en nuestro inventario listas para despacho inmediato.`,
        },
        {
          pregunta: '¿Cómo pago mi pedido?',
          respuesta: isVE
            ? 'Puedes pagar por Pago Móvil BCV, Zelle, Binance Pay o en efectivo en entrega local.'
            : 'Pagas en efectivo al repartidor de la transportadora cuando el paquete llegue a tu dirección.',
        },
      ],
      testimonios: [
        {
          autor: 'Cliente Satisfecho',
          calificacion: 5,
          comentario: 'Excelente producto propio de la tienda. Llegó rápido y en perfecto estado.',
          ciudad: isVE ? 'Caracas' : 'Bogotá',
        },
      ],
    };

    const newStoreProduct: StoreProductItem = {
      id: newSpId,
      tienda_id: data.tiendaId,
      vendedor_id: vId,
      producto_id: newProdId,
      titulo_personalizado: data.nombre,
      precio_venta: data.precioVenta,
      en_vitrina: true,
      destacado: true,
      fecha_agregado: now,
      landing_config: defaultLanding,
    };

    setStoreProducts((prev) => [newStoreProduct, ...prev]);

    if (fbUser) {
      try {
        await setDoc(doc(db, 'products', newProdId), newProduct);
        await setDoc(doc(db, 'store_products', newSpId), newStoreProduct);
      } catch (e) {
        logFsError(e, OperationType.CREATE, `products/${newProdId}`);
      }
    }

    return { productId: newProdId, storeProductId: newSpId };
  };

  const removeStoreProduct = async (storeProductId: string) => {
    setStoreProducts((prev) => prev.filter((sp) => sp.id !== storeProductId));

    if (fbUser) {
      try {
        await deleteDoc(doc(db, 'store_products', storeProductId));
      } catch (e) {
        logFsError(e, OperationType.DELETE, `store_products/${storeProductId}`);
      }
    }
  };

  const getPayoutAccount = (userId?: string): PayoutAccount | undefined => {
    const uId = userId || currentUser?.id;
    if (!uId) return undefined;
    const direct = payoutAccounts.find((acc) => acc.user_id === uId);
    if (direct) return direct;
    const isDemo =
      uId.startsWith('seller-') || uId.startsWith('prov-') || uId.startsWith('admin-') || uId.startsWith('support-');
    if (!isDemo) return undefined;
    if (currentUser?.rol === 'proveedor') {
      return currentCountry === 'VE'
        ? payoutAccounts.find((acc) => acc.user_id === 'prov-ven-01')
        : payoutAccounts.find((acc) => acc.user_id === 'prov-col-01');
    }
    return currentCountry === 'VE'
      ? payoutAccounts.find((acc) => acc.user_id === 'seller-ven-01')
      : payoutAccounts.find((acc) => acc.user_id === 'seller-demo-01');
  };

  const savePayoutAccount = async (
    accountData: Partial<PayoutAccount> & {
      metodo: PayoutMethod;
      numero_cuenta: string;
      titular_nombre: string;
      numero_documento: string;
    }
  ) => {
    const uId = fbUser?.uid || currentUser?.id || 'seller-demo-01';
    const uName = currentUser?.nombre || 'Usuario';
    const uRole = currentUser?.rol || 'vendedor';
    const now = new Date().toISOString();

    const existingIdx = payoutAccounts.findIndex(
      (acc) => acc.user_id === uId || (accountData.id && acc.id === accountData.id)
    );

    let updatedAccount: PayoutAccount;
    if (existingIdx !== -1) {
      updatedAccount = {
        ...payoutAccounts[existingIdx],
        ...accountData,
        user_id: uId,
        user_name: uName,
        user_role: uRole,
        verificada: true,
        fecha_actualizacion: now,
      };
      setPayoutAccounts((prev) => prev.map((a, i) => (i === existingIdx ? updatedAccount : a)));
    } else {
      updatedAccount = {
        id: `payout-${Date.now().toString().slice(-6)}`,
        user_id: uId,
        user_name: uName,
        user_role: uRole,
        pais: accountData.pais || currentUser?.pais || currentCountry,
        metodo: accountData.metodo,
        banco_nombre: accountData.banco_nombre || 'Banco Principal',
        tipo_cuenta: accountData.tipo_cuenta || 'ahorros',
        numero_cuenta: accountData.numero_cuenta,
        titular_nombre: accountData.titular_nombre,
        tipo_documento: accountData.tipo_documento || 'CC',
        numero_documento: accountData.numero_documento,
        telefono_contacto: accountData.telefono_contacto || currentUser?.telefono || '',
        correo_contacto: accountData.correo_contacto || currentUser?.correo || '',
        verificada: true,
        fecha_actualizacion: now,
      };
      setPayoutAccounts((prev) => [updatedAccount, ...prev]);
    }

    if (fbUser) {
      try {
        await setDoc(doc(db, 'payout_accounts', updatedAccount.id), updatedAccount, { merge: true });
      } catch (err) {
        logFsError(err, OperationType.WRITE, `payout_accounts/${updatedAccount.id}`);
      }
    }
  };

  const updatePlatformSplitConfig = async (updates: Partial<PlatformSplitConfig>) => {
    const nextConfig = { ...platformSplitConfig, ...updates };
    setPlatformSplitConfig(nextConfig);

    if (fbUser) {
      try {
        await setDoc(doc(db, 'system_config', 'platform_split'), nextConfig, { merge: true });
      } catch (err) {
        logFsError(err, OperationType.WRITE, 'system_config/platform_split');
      }
    }
  };

  const getUserAvailableBalance = (userId?: string) => {
    const uId = userId || currentUser?.id;
    const isSupplier = currentUser?.rol === 'proveedor';
    const isAdmin = currentUser?.rol === 'admin';
    const targetMoneda = currentCountry === 'VE' ? 'USD' : 'COP';

    const matchesCountry = (o: Order) => {
      const ordCountry: CountryCode = o.pais || (o.moneda === 'USD' || o.id.startsWith('ord-ven-') ? 'VE' : 'CO');
      return ordCountry === currentCountry;
    };

    const userOrders = orders.filter((o) => {
      if (!matchesCountry(o)) return false;
      if (isAdmin) return true;
      if (isSupplier) {
        return o.proveedor_id === uId || (uId?.startsWith('prov-') && o.proveedor_id.startsWith('prov-'));
      }
      return o.vendedor_id === uId || (uId?.startsWith('seller-') && o.vendedor_id.startsWith('seller-'));
    });

    const deliveredOrders = userOrders.filter((o) => o.estado === 'entregado');
    const inTransitOrders = userOrders.filter((o) =>
      ['confirmado', 'en_preparacion', 'despachado', 'en_transito'].includes(o.estado)
    );

    const totalDelivered = isSupplier
      ? deliveredOrders.reduce((acc, curr) => acc + (curr.costo_producto || 0), 0)
      : isAdmin
      ? deliveredOrders.reduce((acc, curr) => acc + (curr.comision_plataforma || 0), 0)
      : deliveredOrders.reduce((acc, curr) => acc + (curr.ganancia_estimada || 0), 0);

    const saldoEnTransito = isSupplier
      ? inTransitOrders.reduce((acc, curr) => acc + (curr.costo_producto || 0), 0)
      : isAdmin
      ? inTransitOrders.reduce((acc, curr) => acc + (curr.comision_plataforma || 0), 0)
      : inTransitOrders.reduce((acc, curr) => acc + (curr.ganancia_estimada || 0), 0);

    const userWithdrawals = withdrawalRequests.filter(
      (w) =>
        w.moneda === targetMoneda &&
        (isAdmin || w.user_id === uId || (uId?.startsWith('seller-') && w.user_id === (currentCountry === 'VE' ? 'seller-ven-01' : 'seller-demo-01'))) &&
        ['aprobado', 'completado', 'en_proceso'].includes(w.estado)
    );
    const totalWithdrawn = userWithdrawals.reduce((acc, curr) => acc + curr.monto, 0);

    const demoBase = currentCountry === 'CO' ? 450000 : 120;
    const totalGenerado = Math.round((totalDelivered + demoBase) * 100) / 100;
    const saldoDisponible = Math.max(0, Math.round((totalGenerado - totalWithdrawn) * 100) / 100);

    return {
      saldoDisponible,
      saldoEnTransito: Math.round(saldoEnTransito * 100) / 100,
      totalGenerado,
    };
  };

  const createWithdrawalRequest = async (monto: number, moneda: 'COP' | 'USD'): Promise<string> => {
    const uId = fbUser?.uid || currentUser?.id || 'seller-demo-01';
    const account = getPayoutAccount(uId);
    const newId = `ret-${Date.now().toString().slice(-6)}`;
    const now = new Date().toISOString();

    const summary = account
      ? `${account.banco_nombre} ${account.tipo_cuenta.toUpperCase()} No. ${account.numero_cuenta} (${account.titular_nombre} - ${account.tipo_documento} ${account.numero_documento})`
      : `Cuenta Principal (${currentUser?.nombre || 'Titular'})`;

    const newReq: WithdrawalRequest = {
      id: newId,
      user_id: uId,
      user_name: currentUser?.nombre || 'Usuario',
      user_role: currentUser?.rol || 'vendedor',
      pais: currentCountry,
      monto,
      moneda,
      metodo: account?.banco_nombre || 'Transferencia Bancaria',
      cuenta_destino_resumen: summary,
      estado: 'en_proceso',
      fecha_solicitud: now,
    };

    setWithdrawalRequests((prev) => [newReq, ...prev]);

    if (fbUser) {
      try {
        await setDoc(doc(db, 'withdrawal_requests', newId), newReq);
      } catch (err) {
        logFsError(err, OperationType.CREATE, `withdrawal_requests/${newId}`);
      }
    }

    return newId;
  };

  const updateWithdrawalRequestStatus = async (
    requestId: string,
    estado: WithdrawalRequest['estado'],
    notaAdmin?: string,
    comprobanteUrl?: string
  ) => {
    const now = new Date().toISOString();
    setWithdrawalRequests((prev) =>
      prev.map((r) => {
        if (r.id === requestId) {
          return {
            ...r,
            estado,
            nota_admin: notaAdmin || r.nota_admin,
            comprobante_url: comprobanteUrl || r.comprobante_url,
            fecha_pago: estado === 'completado' ? now : r.fecha_pago,
          };
        }
        return r;
      })
    );

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'withdrawal_requests', requestId), {
          estado,
          ...(notaAdmin ? { nota_admin: notaAdmin } : {}),
          ...(comprobanteUrl ? { comprobante_url: comprobanteUrl } : {}),
          ...(estado === 'completado' ? { fecha_pago: now } : {}),
        });
      } catch (err) {
        logFsError(err, OperationType.UPDATE, `withdrawal_requests/${requestId}`);
      }
    }
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        fbUser,
        currentRole,
        setCurrentRole,
        currentCountry,
        setCurrentCountry,
        products,
        suppliers,
        orders,
        savedProducts,
        incidents,
        orderHistory,
        stores,
        storeProducts,
        payoutAccounts,
        platformSplitConfig,
        withdrawalRequests,
        isLoading,
        loginWithGoogle,
        logout,
        selectDemoUser,
        selectDemoAccount,
        registerNewUser,
        createOrUpdateStore,
        createOwnProductForStore,
        addProductToStore,
        updateStoreProduct,
        removeStoreProduct,
        getSellerStore,
        getStoreProducts,
        savePayoutAccount,
        getPayoutAccount,
        updatePlatformSplitConfig,
        createWithdrawalRequest,
        updateWithdrawalRequestStatus,
        getUserAvailableBalance,
        saveProductForSeller,
        removeSavedProduct,
        createOrder,
        updateOrderStatus,
        addProduct,
        updateProduct,
        addSupplier,
        addIncident,
        resolveIncident,
        calculateMargin,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
