import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { NavTab } from './types';
import { SetupNoticeScreen } from './components/SetupNoticeScreen';
import { LoginScreen } from './components/LoginScreen';
import { Layout } from './components/Layout';
import { WelcomeTour } from './components/WelcomeTour';
import { RobotAutoTour } from './components/RobotAutoTour';
import { GeminiAssistant } from './components/GeminiAssistant';
import { StarRain } from './components/StarRain';
import { BrandLogo } from './components/BrandLogo';
import { DashboardPage } from './pages/DashboardPage';
import { EncargosPage } from './pages/EncargosPage';
import { RecetasPage } from './pages/RecetasPage';
import { GastosPage } from './pages/GastosPage';
import { ClientesPage } from './pages/ClientesPage';
import { ReportesPage } from './pages/ReportesPage';
import { AyudaPage } from './pages/AyudaPage';

const AppShell: React.FC = () => {
  const { isSupabaseConfigured, session, authLoading, demoMode, starRainActive } = useApp();
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [newOrderTrigger, setNewOrderTrigger] = useState(0);
  const [newExpenseTrigger, setNewExpenseTrigger] = useState(0);
  const [highlightOrderId, setHighlightOrderId] = useState<string | null>(null);

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-4">
        <BrandLogo size="lg" className="animate-pulse" />
        <p className="text-sm font-bold text-[#C2185B]">Cargando Dulce Samantha...</p>
      </div>
    );
  }

  if (!isSupabaseConfigured && !demoMode) {
    return <SetupNoticeScreen />;
  }

  if (isSupabaseConfigured && !session && !demoMode) {
    return <LoginScreen />;
  }

  const handleQuickNewOrder = () => {
    setActiveTab('encargos');
    setNewOrderTrigger((n) => n + 1);
  };

  const handleQuickNewExpense = () => {
    setActiveTab('gastos');
    setNewExpenseTrigger((n) => n + 1);
  };

  const handleOpenOrder = (encargoId: string) => {
    setHighlightOrderId(encargoId);
    setActiveTab('encargos');
  };

  return (
    <>
      <Layout activeTab={activeTab} onSelectTab={setActiveTab}>
        {activeTab === 'dashboard' && (
          <DashboardPage
            onNavigate={setActiveTab}
            onQuickNewOrder={handleQuickNewOrder}
            onQuickNewExpense={handleQuickNewExpense}
            onOpenOrder={handleOpenOrder}
          />
        )}
        {activeTab === 'encargos' && (
          <EncargosPage
            openNewTrigger={newOrderTrigger}
            highlightOrderId={highlightOrderId}
            onClearHighlight={() => setHighlightOrderId(null)}
          />
        )}
        {activeTab === 'recetas' && <RecetasPage />}
        {activeTab === 'gastos' && <GastosPage openNewTrigger={newExpenseTrigger} />}
        {activeTab === 'clientes' && <ClientesPage />}
        {activeTab === 'reportes' && <ReportesPage />}
        {activeTab === 'ayuda' && <AyudaPage />}
      </Layout>

      <WelcomeTour onNavigate={setActiveTab} />
      <RobotAutoTour onNavigate={setActiveTab} />
      <GeminiAssistant currentTab={activeTab} onNavigate={setActiveTab} />
      <StarRain active={starRainActive} />
    </>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
