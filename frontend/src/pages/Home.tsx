import React, { useEffect, useState, useCallback } from 'react';
import { Project, ProjectStats, SpigotMCStats, PaperStats, SteamWorkshopStats, CloudflareDomain, CloudflareStats } from '../types/statistics';
import { HuggingFaceModelStats } from '../types/api-responses';
import ThemeToggle from '../components/ThemeToggle';
import ModsSection from '../renderer/ModsSection';
import DiscordBotsSection from '../renderer/DiscordBotsSection';
import { getCache, setCache } from '../utils/cache';
import Hero from '../components/Hero';
import { Link, useParams } from 'react-router-dom';
import { getPathByTab, getRouteByPath, TabKey } from '../seo/routes';
import { useSeo } from '../seo/useSeo';
import NotFound from './NotFound';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ChartOptions
} from 'chart.js';
import About from '../components/About';
import { useTheme } from '../context/ThemeContext';
import PluginsSection from '../renderer/PluginsSection';
import PapersSection from '../renderer/PapersSection';
import AiModelsSection from '../renderer/AiModelsSection';
import WebsitesSection from '../renderer/WebsitesSection';
import { sortProjects, sortAiModels, sortSteamMods, sortCloudflareDomains } from '../utils/sorting';
import {
  fetchSteamModsApi,
  fetchProjectsApi,
  fetchProjectStatsApi,
  fetchAiModelsApi,
  fetchAiModelStatsApi,
  fetchCloudflareDataApi,
  fetchDomainStatsApi,
} from '../utils/api';
import { fetchAuditLoggerV1GuildCount } from '../utils/auditlogger';


ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

interface DiscordBotStats {
  name: string;
  servers: number;
  estimatedUsers: number;
  isV2: boolean;
  lastUpdated: Date;
  loading?: boolean;
  dataSource?: string;
}

// Background list fetches must not put the whole page into the global
// error state (and so must not blank prerendered pages when the API is
// down at build time). Detail fetches triggered by the user keep setError.
const ignoreBackgroundError = (message: string) => console.error(message);

const Projects: React.FC = () => {
  const { section } = useParams<{ section?: string }>();
  const route = section === undefined ? getRouteByPath('/') : getRouteByPath(`/${section}`);
  const activeTab: TabKey = route?.tab ?? 'papers';
  const [auditLoggerV1Count, setAuditLoggerV1Count] = useState<number | null>(null);
  const [auditLoggerV1Loading, setAuditLoggerV1Loading] = useState<boolean>(true);

  useEffect(() => {
    async function fetchCount() {
      setAuditLoggerV1Loading(true);
      const count = await fetchAuditLoggerV1GuildCount();
      setAuditLoggerV1Count(count);
      setAuditLoggerV1Loading(false);
    }
    fetchCount();
  }, []);

  const discordBots: DiscordBotStats[] = [
    {
      name: 'Auditlogger V2',
      servers: 275,
      estimatedUsers: 275 * 500,
      isV2: true,
      lastUpdated: new Date(),
    },
    {
      name: 'Auditlogger V1',
      servers: auditLoggerV1Count ?? 0,
      estimatedUsers: (auditLoggerV1Count ?? 0) * 500,
      isV2: false,
      lastUpdated: new Date(),
      // Custom property for loading state
      loading: auditLoggerV1Loading,
      dataSource: 'AuditLogger API',
    },
  ];

  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<ProjectStats | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [spigotStats, setSpigotStats] = useState<SpigotMCStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingStats, setLoadingStats] = useState(false);
  const [loadingSpigot, setLoadingSpigot] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedDiscordBot, setSelectedDiscordBot] = useState<DiscordBotStats | null>(null);
  const [aiModels, setAiModels] = useState<HuggingFaceModelStats[]>([]);
  const [selectedAiModel, setSelectedAiModel] = useState<HuggingFaceModelStats | null>(null);
  const [loadingAiStats, setLoadingAiStats] = useState(false);
  const [selectedPaper, setSelectedPaper] = useState<PaperStats | null>(null);
  const [steamMods, setSteamMods] = useState<SteamWorkshopStats[]>([]);
  const [selectedMod, setSelectedMod] = useState<SteamWorkshopStats | null>(null);
  const [loadingMods, setLoadingMods] = useState(false);
  const [showDiscordModal, setShowDiscordModal] = useState(false);
  const [cloudflareDomains, setCloudflareDomains] = useState<CloudflareDomain[]>([]);
  const [selectedDomain, setSelectedDomain] = useState<CloudflareDomain | null>(null);
  const [domainStats, setDomainStats] = useState<CloudflareStats | null>(null);
  const [loadingDomains, setLoadingDomains] = useState(false);
  const [loadingDomainStats, setLoadingDomainStats] = useState(false);
  const { theme } = useTheme();

  const papers: PaperStats[] = [
    {
      title: 'Tiny-Toxic-Detector: A compact transformer-based model for toxic content detection',
      type: 'Preprint',
      url: 'https://doi.org/10.48550/arXiv.2409.02114',
      authors: ['Michiel Kamphuis'],
      abstract: 'This paper presents Tiny-toxic-detector, a compact transformer-based model designed for toxic content detection. Despite having only 2.1 million parameters, Tiny-toxic-detector achieves competitive performance on benchmark datasets, with 90.97% accuracy on ToxiGen and 86.98% accuracy on the Jigsaw dataset, rivaling models over 50 times its size. This efficiency enables deployment in resource-constrained environments, addressing the need for effective content moderation tools that balance performance with computational efficiency. The model architecture features 4 transformer encoder layers, each with 2 attention heads, an embedding dimension of 64, and a feedforward dimension of 128. Trained on both public and private datasets, Tiny-toxic-detector demonstrates the potential of efficient, task-specific models for addressing online toxicity. The paper covers the model architecture, training process, performance benchmarks, and limitations, underscoring its suitability for applications such as social media monitoring and content moderation. By achieving results comparable to much larger models while significantly reducing computational demands, Tiny-toxic-detector represents progress toward more sustainable and scalable AI-driven content moderation solutions.',
      lastUpdated: new Date('2024-08-29'),
    },
    {
      title: 'EasyMath: A 0-shot Math Benchmark for SLMs',
      type: 'Preprint',
      url: 'https://arxiv.org/abs/2505.14852',
      authors: ['Drishya Karki', 'Michiel Kamphuis', 'Angelecia Frey'],
      abstract: 'EasyMath is a compact benchmark for practical math reasoning in small language models. It covers thirteen categories, from basic arithmetic and order of operations to word problems, algebraic expressions, edge cases, and omits specialist topics. We tested 23 models (14M to 4B parameters) using exact, numerical, and symbolic checks on free-form answers in a zero-shot setting. Accuracy rises with size and training, chain-of-thought adds modest gains, and consistency improves at scale.',
      lastUpdated: new Date('2025-05-20'),
    },
    {
      title: 'Humanized SmolLM2 Models: Technical Report',
      type: 'Report',
      url: 'https://www.assistantslab.com/research/smollm2-report',
      authors: ['AssistantsLab Research Team'],
      abstract: 'This report details the development, training, evaluation, and limitations of the humanized variants of the SmolLM2 family of language models. These models have been optimized using Direct Preference Optimization (DPO) on the Human-Like-DPO-Dataset—with additional fine-tuning on the UltraFeedback dataset for the 135M variant—to generate more natural, human-like responses in conversational settings. We also discuss the benefits of using a system prompt that outlines the model`s personality to further enhance response quality.',
      lastUpdated: new Date(),
    },
  ];

  const papersJsonLd =
    route && (route.path === '/' || route.path === '/papers')
      ? {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          itemListElement: papers.map((paper, index) => {
            const item: Record<string, unknown> = {
              '@type': 'ScholarlyArticle',
              headline: paper.title,
              author: paper.authors.map((name) => ({ '@type': 'Person', name })),
              url: paper.url,
              abstract: paper.abstract,
            };
            // The AssistantsLab report uses new Date() as lastUpdated, so it
            // has no stable publication date to publish.
            if (!paper.url.includes('assistantslab.com')) {
              item.datePublished = paper.lastUpdated.toISOString().slice(0, 10);
            }
            return { '@type': 'ListItem', position: index + 1, item };
          }),
        }
      : undefined;

  useSeo({
    title: route?.title ?? 'Page not found · Michiel Kamphuis',
    description: route?.description ?? 'This page does not exist.',
    path: route?.path ?? `/${section ?? ''}`,
    jsonLd: papersJsonLd,
    noindex: !route,
  });

  const fetchSteamMods = useCallback(() =>
    fetchSteamModsApi(getCache, setCache, selectedMod, setSteamMods, setSelectedMod, setLoadingMods, ignoreBackgroundError),
    [selectedMod]
  );

  const fetchDomainStats = useCallback((domainId: string) =>
    fetchDomainStatsApi(domainId, setDomainStats, setLoadingDomainStats),
    []
  );

  const getTrafficChartData = () => {
    if (!domainStats) return null;

    const sortedTraffic = [...domainStats.traffic].sort((a, b) => 
      new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    return {
      labels: sortedTraffic.map(t => new Date(t.date).toLocaleDateString()),
      datasets: [
        {
          label: 'Daily Requests',
          data: sortedTraffic.map(t => t.requests),
          borderColor: 'rgb(75, 192, 192)',
          tension: 0.1,
          fill: false
        }
      ]
    };
  };

  const chartOptions: ChartOptions<'line'> = {
    responsive: true,
    plugins: {
      legend: {
        position: 'top' as const,
      },
      title: {
        display: true,
        text: 'Daily Traffic'
      }
    },
    scales: {
      y: {
        beginAtZero: true
      }
    }
  };

  const fetchCloudflareData = useCallback(() =>
    fetchCloudflareDataApi(setCloudflareDomains, fetchDomainStats, setLoadingDomains),
    [fetchDomainStats]
  );

  useEffect(() => {
    // Load papers data first as it's hardcoded
    setLoading(false);

    // Load other data in the background
    const loadBackgroundData = async () => {
      try {
        // Load Minecraft plugins data
        fetchProjects().catch(console.error);
        
        // Load AI models data
        fetchAiModels().catch(console.error);
        
        // Load Steam Workshop mods data
        fetchSteamMods().catch(console.error);
      } catch (error) {
        console.error('Error loading background data:', error);
      }
    };

    loadBackgroundData();
  }, [fetchSteamMods]);

  useEffect(() => {
    fetchCloudflareData();
  }, [fetchCloudflareData]);

  const fetchProjects = () =>
    fetchProjectsApi(getCache, setCache, setProjects, ignoreBackgroundError);

  const fetchProjectStats = (projectId: number) => {
    setSelectedProjectId(projectId);
    fetchProjectStatsApi(
      projectId,
      getCache,
      setSelectedProject,
      setSpigotStats,
      setLoadingStats,
      setLoadingSpigot,
      setError,
      setCache
    );
  };

  const fetchAiModels = () =>
    fetchAiModelsApi(getCache, setCache, setAiModels, ignoreBackgroundError);

  const fetchAiModelStats = (modelId: string) =>
    fetchAiModelStatsApi(
      modelId,
      getCache,
      setSelectedAiModel,
      setLoadingAiStats,
      setError,
      setCache
    );

  useEffect(() => {
    fetchSteamMods();
  }, [fetchSteamMods]);

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat().format(num);
  };

  const getAuthorFromPath = (fullPath: string): string => {
    return fullPath.split('/')[0];
  };

  const sortedProjects = React.useMemo(() => sortProjects(projects), [projects]);
  const sortedAiModels = React.useMemo(() => sortAiModels(aiModels), [aiModels]);
  const sortedSteamMods = React.useMemo(() => sortSteamMods(steamMods), [steamMods]);
  const sortedCloudflareDomains = React.useMemo(() => sortCloudflareDomains(cloudflareDomains), [cloudflareDomains]);

  if (!route) {
    return <NotFound />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center dark:bg-gray-900 dark:text-white">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center dark:bg-gray-900">
        <p className="text-red-600 dark:text-red-400">Error: {error}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors">
      {/* Theme Toggle */}
      <div className="absolute top-4 right-4 z-10">
        <ThemeToggle />
      </div>
      
      {/* Hero Section */}
      <Hero />
      
      {/* Tabs Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h2 className="text-3xl font-bold text-center mb-8 dark:text-white">Projects</h2>
        
        <div className="flex flex-wrap gap-2 mb-8 justify-center">
          <Link
            to={getPathByTab('papers')}
            preventScrollReset
            aria-current={activeTab === 'papers' ? 'page' : undefined}
            className={`px-4 py-2 rounded-lg transition-colors ${
              activeTab === 'papers'
                ? (theme === 'dark' ? 'bg-blue-600 text-white' : 'bg-blue-700 text-white')
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
            }`}
          >
            Papers
          </Link>
          <Link
            to={getPathByTab('minecraft')}
            preventScrollReset
            aria-current={activeTab === 'minecraft' ? 'page' : undefined}
            className={`px-4 py-2 rounded-lg transition-colors ${
              activeTab === 'minecraft'
                ? (theme === 'dark' ? 'bg-blue-500 text-white' : 'bg-blue-700 text-white')
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
            }`}
          >
            Minecraft Plugins
          </Link>
          <Link
            to={getPathByTab('discord')}
            preventScrollReset
            aria-current={activeTab === 'discord' ? 'page' : undefined}
            className={`px-4 py-2 rounded-lg transition-colors ${
              activeTab === 'discord'
                ? (theme === 'dark' ? 'bg-blue-500 text-white' : 'bg-blue-700 text-white')
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
            }`}
          >
            Discord Bots
          </Link>
          <Link
            to={getPathByTab('ai')}
            preventScrollReset
            aria-current={activeTab === 'ai' ? 'page' : undefined}
            className={`px-4 py-2 rounded-lg transition-colors ${
              activeTab === 'ai'
                ? (theme === 'dark' ? 'bg-blue-500 text-white' : 'bg-blue-700 text-white')
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
            }`}
          >
            AI Models
          </Link>
          <Link
            to={getPathByTab('websites')}
            preventScrollReset
            aria-current={activeTab === 'websites' ? 'page' : undefined}
            className={`px-4 py-2 rounded-lg transition-colors ${
              activeTab === 'websites'
                ? (theme === 'dark' ? 'bg-blue-500 text-white' : 'bg-blue-700 text-white')
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
            }`}
          >
            Websites
          </Link>
          <Link
            to={getPathByTab('mods')}
            preventScrollReset
            aria-current={activeTab === 'mods' ? 'page' : undefined}
            className={`px-4 py-2 rounded-lg transition-colors ${
              activeTab === 'mods'
                ? (theme === 'dark' ? 'bg-blue-500 text-white' : 'bg-blue-700 text-white')
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
            }`}
          >
            Mods
          </Link>
        </div>

        {/* Content Section */}
        {activeTab === 'minecraft' ? (
          <PluginsSection
            sortedProjects={sortedProjects}
            selectedProjectId={selectedProjectId}
            setSelectedProjectId={setSelectedProjectId}
            fetchProjectStats={fetchProjectStats}
            projects={projects}
            selectedProject={selectedProject}
            loadingStats={loadingStats}
            loadingSpigot={loadingSpigot}
            spigotStats={spigotStats}
            theme={theme}
            formatNumber={formatNumber}
          />
        ) : activeTab === 'discord' ? (
          <DiscordBotsSection
            discordBots={discordBots}
            selectedDiscordBot={selectedDiscordBot}
            setSelectedDiscordBot={setSelectedDiscordBot}
            formatNumber={formatNumber}
          />
        ) : activeTab === 'websites' ? (
          <WebsitesSection
            sortedCloudflareDomains={sortedCloudflareDomains}
            selectedDomain={selectedDomain}
            setSelectedDomain={setSelectedDomain}
            fetchDomainStats={fetchDomainStats}
            loadingDomains={loadingDomains}
            loadingDomainStats={loadingDomainStats}
            domainStats={domainStats}
            formatNumber={formatNumber}
            getTrafficChartData={getTrafficChartData}
            chartOptions={chartOptions}
          />
        ) : activeTab === 'papers' ? (
          <PapersSection
            papers={papers}
            selectedPaper={selectedPaper}
            setSelectedPaper={setSelectedPaper}
          />
        ) : activeTab === 'mods' ? (
          <ModsSection
            sortedSteamMods={sortedSteamMods}
            selectedMod={selectedMod}
            setSelectedMod={setSelectedMod}
            loadingMods={loadingMods}
            formatNumber={formatNumber}
          />
        ) : (
          <AiModelsSection
            sortedAiModels={sortedAiModels}
            selectedAiModel={selectedAiModel}
            fetchAiModelStats={fetchAiModelStats}
            loadingAiStats={loadingAiStats}
            formatNumber={formatNumber}
            getAuthorFromPath={getAuthorFromPath}
          />
        )}
      </div>
      
      {/* Divider - Full width */}
      <div className="w-full border-t border-gray-200 dark:border-gray-700 my-8"></div>
      <About showDiscordModal={showDiscordModal} setShowDiscordModal={setShowDiscordModal} />
    </div>
  );
}

export default Projects;