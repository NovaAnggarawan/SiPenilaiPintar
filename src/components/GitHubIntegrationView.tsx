import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FolderGit2,
  GitBranch,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  UploadCloud,
} from 'lucide-react';
import type {
  GitHubBackupResult,
  GitHubConfigStatus,
  GitHubRepo,
  GitHubUser,
} from '../types/grading';

interface GitHubIntegrationViewProps {
  sessionToken: string | null;
  user: GitHubUser | null;
  onAuthSuccess: (sessionToken: string, user: GitHubUser) => void;
  onDisconnected: () => void;
  onDatabaseRestored: () => Promise<void>;
  studentCount: number;
}

export function GitHubIntegrationView({
  sessionToken,
  user,
  onAuthSuccess,
  onDisconnected,
  onDatabaseRestored,
  studentCount,
}: GitHubIntegrationViewProps) {
  const [config, setConfig] = useState<GitHubConfigStatus | null>(null);
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [selectedRepoFullName, setSelectedRepoFullName] = useState('');
  const [branch, setBranch] = useState('main');
  const [folderPath, setFolderPath] = useState('arsip-nilai');

  const [newRepoOpen, setNewRepoOpen] = useState(false);
  const [newRepoName, setNewRepoName] = useState('sinilai-hadir-arsip');
  const [newRepoPrivate, setNewRepoPrivate] = useState(true);

  const [loadingRepos, setLoadingRepos] = useState(false);
  const [busyAction, setBusyAction] = useState<'connect' | 'create' | 'backup' | 'restore' | null>(null);
  const [copiedCallback, setCopiedCallback] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [backupResult, setBackupResult] = useState<GitHubBackupResult | null>(null);

  const activeCallbackUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/auth/callback`
      : config?.callbackUrl || '';

  useEffect(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    fetch(`/api/github/config?origin=${encodeURIComponent(origin)}`)
      .then((res) => res.json())
      .then((data: GitHubConfigStatus) => setConfig(data))
      .catch(() => {
        setConfig({
          configured: false,
          callbackUrl: activeCallbackUrl,
        });
      });
  }, [activeCallbackUrl]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin || '';
      if (!origin.endsWith('.run.app') && !origin.includes('localhost')) {
        return;
      }
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS' && event.data.sessionToken && event.data.user) {
        setErrorMsg('');
        setSuccessMsg(`Terhubung sebagai @${event.data.user.login}.`);
        onAuthSuccess(event.data.sessionToken as string, event.data.user as GitHubUser);
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        setErrorMsg(event.data.error || 'Otorisasi GitHub gagal.');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onAuthSuccess]);

  useEffect(() => {
    if (sessionToken) {
      fetchRepos(sessionToken);
    } else {
      setRepos([]);
      setSelectedRepoFullName('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionToken]);

  async function fetchRepos(token: string) {
    setLoadingRepos(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/github/repos', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          onDisconnected();
        }
        throw new Error(data.error || 'Gagal memuat repositori GitHub.');
      }
      const list = (data.repos || []) as GitHubRepo[];
      setRepos(list);
      if (list.length > 0 && !selectedRepoFullName) {
        setSelectedRepoFullName(list[0].full_name);
        setBranch(list[0].default_branch || 'main');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengambil daftar repositori.');
    } finally {
      setLoadingRepos(false);
    }
  }

  async function handleConnectGitHub() {
    setBusyAction('connect');
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const origin = window.location.origin;
      const res = await fetch(`/api/github/auth/url?origin=${encodeURIComponent(origin)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyiapkan URL otorisasi GitHub.');
      }
      const popup = window.open(
        data.url,
        'github_oauth_popup',
        'width=620,height=720'
      );
      if (!popup) {
        setErrorMsg('Popup diblokir browser. Izinkan jendela popup untuk menghubungkan GitHub.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuka otorisasi GitHub.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDisconnect() {
    if (sessionToken) {
      await fetch('/api/github/disconnect', {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}` },
      }).catch(() => undefined);
    }
    setBackupResult(null);
    setSuccessMsg('');
    onDisconnected();
  }

  async function handleCreateRepo(e: React.FormEvent) {
    e.preventDefault();
    if (!sessionToken || !newRepoName.trim()) return;
    setBusyAction('create');
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch('/api/github/repos', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          name: newRepoName.trim(),
          isPrivate: newRepoPrivate,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal membuat repositori baru.');
      const created = data.repo as GitHubRepo;
      setRepos((prev) => [created, ...prev]);
      setSelectedRepoFullName(created.full_name);
      setBranch(created.default_branch || 'main');
      setNewRepoOpen(false);
      setSuccessMsg(`Repositori ${created.full_name} berhasil dibuat.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat repositori.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleBackupToGitHub() {
    if (!sessionToken || !selectedRepoFullName) return;
    const [owner, repo] = selectedRepoFullName.split('/');
    setBusyAction('backup');
    setErrorMsg('');
    setSuccessMsg('');
    setBackupResult(null);
    try {
      const res = await fetch('/api/github/backup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ owner, repo, branch, folderPath }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan arsip ke GitHub.');
      setBackupResult(data as GitHubBackupResult);
      setSuccessMsg(data.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim backup ke GitHub.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRestoreFromGitHub() {
    if (!sessionToken || !selectedRepoFullName) return;
    const [owner, repo] = selectedRepoFullName.split('/');
    setBusyAction('restore');
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch('/api/github/restore', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ owner, repo, branch, folderPath }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memulihkan data dari GitHub.');
      await onDatabaseRestored();
      setSuccessMsg(data.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memulihkan data dari GitHub.');
    } finally {
      setBusyAction(null);
    }
  }

  function handleCopyCallback() {
    if (!activeCallbackUrl) return;
    navigator.clipboard.writeText(activeCallbackUrl);
    setCopiedCallback(true);
    setTimeout(() => setCopiedCallback(false), 2000);
  }

  const selectedRepoObj = repos.find((r) => r.full_name === selectedRepoFullName) || null;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Integrasi GitHub (OAuth &amp; Sinkronisasi Arsip)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Hubungkan akun GitHub Anda untuk mencadangkan dan memulihkan database nilai rapot ({studentCount} siswa), absensi, dan laporan CSV langsung ke repositori.
          </p>
        </div>
        {user && (
          <button
            type="button"
            onClick={handleDisconnect}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <LogOut className="w-4 h-4" />
            Putuskan (@{user.login})
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-lg px-4 py-3">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm rounded-lg px-4 py-3 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Panduan Konfigurasi OAuth GitHub */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Pengaturan GitHub OAuth App
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {config?.configured
                ? 'Kredensial OAuth server (GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET) sudah terpasang dan siap digunakan.'
                : 'Daftarkan OAuth App di GitHub Developer Settings lalu masukkan GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET di panel Secrets AI Studio.'}
            </p>
          </div>
          <a
            href="https://github.com/settings/developers"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 whitespace-nowrap shrink-0"
          >
            Buka GitHub Developer Settings
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1.5">
            <p className="text-xs font-medium text-slate-600">
              Authorization Callback URL (salin persis ke GitHub OAuth App)
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-xs font-mono-num text-slate-900 bg-white border border-slate-200 rounded px-2.5 py-1.5 truncate">
                {activeCallbackUrl}
              </code>
              <button
                type="button"
                onClick={handleCopyCallback}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                {copiedCallback ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCallback ? 'Disalin' : 'Salin'}
              </button>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1.5">
            <p className="text-xs font-medium text-slate-600">
              Variabel Secrets yang Diperlukan di Server
            </p>
            <p className="text-xs font-mono-num text-slate-800">
              GITHUB_CLIENT_ID · GITHUB_CLIENT_SECRET
            </p>
            <p className="text-[11px] text-slate-500">
              Status server:{' '}
              <span className={config?.configured ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                {config?.configured ? 'Terhubung & Siap OAuth' : 'Menunggu konfigurasi Secrets'}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Panel Koneksi Akun & Operasi Repo */}
      {!user || !sessionToken ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center text-slate-800">
            <GitBranch className="w-6 h-6" />
          </div>
          <div className="max-w-lg mx-auto space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900">
              Hubungkan Akun GitHub Sekolah / Guru
            </h2>
            <p className="text-xs text-slate-600">
              Otorisasi dilakukan melalui jendela popup resmi GitHub. Token akses disimpan aman di memori server dan tidak pernah diekspos ke penyimpanan browser.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={handleConnectGitHub}
              disabled={busyAction === 'connect' || !config?.configured}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors"
            >
              <GitBranch className="w-4 h-4" />
              {busyAction === 'connect' ? 'Membuka GitHub...' : 'Hubungkan Akun GitHub'}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Pemilihan & Pembuatan Repositori */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <img
                  src={user.avatar_url}
                  alt={user.login}
                  className="w-10 h-10 rounded-full border border-slate-200"
                />
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {user.name || user.login}
                  </p>
                  <a
                    href={user.html_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-mono-num text-teal-700 hover:underline inline-flex items-center gap-1"
                  >
                    @{user.login}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
              <button
                type="button"
                onClick={() => fetchRepos(sessionToken)}
                disabled={loadingRepos}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingRepos ? 'animate-spin' : ''}`} />
                Muat Ulang Repo
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-700">
                  Pilih Repositori Tujuan
                </label>
                <button
                  type="button"
                  onClick={() => setNewRepoOpen((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Buat Repositori Baru
                </button>
              </div>

              {newRepoOpen && (
                <form
                  onSubmit={handleCreateRepo}
                  className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3"
                >
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nama Repositori Baru
                    </label>
                    <input
                      type="text"
                      required
                      value={newRepoName}
                      onChange={(e) => setNewRepoName(e.target.value)}
                      placeholder="sinilai-hadir-arsip"
                      className="w-full px-3 py-2 text-xs font-mono-num border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={newRepoPrivate}
                        onChange={(e) => setNewRepoPrivate(e.target.checked)}
                        className="rounded border-slate-300 text-teal-700"
                      />
                      Repositori Privat (Disarankan untuk data siswa)
                    </label>
                    <button
                      type="submit"
                      disabled={busyAction === 'create'}
                      className="px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60"
                    >
                      {busyAction === 'create' ? 'Membuat...' : 'Buat Repo'}
                    </button>
                  </div>
                </form>
              )}

              <select
                value={selectedRepoFullName}
                onChange={(e) => {
                  const full = e.target.value;
                  setSelectedRepoFullName(full);
                  const found = repos.find((r) => r.full_name === full);
                  if (found) setBranch(found.default_branch || 'main');
                }}
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg bg-white"
              >
                {repos.length === 0 ? (
                  <option value="">Belum ada repositori ditemukan</option>
                ) : (
                  repos.map((r) => (
                    <option key={r.id} value={r.full_name}>
                      {r.full_name} ({r.private ? 'Privat' : 'Publik'})
                    </option>
                  ))
                )}
              </select>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Branch Target
                  </label>
                  <input
                    type="text"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Folder Arsip di Repo
                  </label>
                  <input
                    type="text"
                    value={folderPath}
                    onChange={(e) => setFolderPath(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {selectedRepoObj && (
                <div className="text-xs text-slate-500 flex items-center justify-between pt-1">
                  <span>Branch default: {selectedRepoObj.default_branch}</span>
                  <a
                    href={selectedRepoObj.html_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-teal-700 hover:underline inline-flex items-center gap-1"
                  >
                    Lihat di GitHub
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Push Backup & Restore */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
            <div className="flex items-center gap-2.5 border-b border-slate-200 pb-4">
              <FolderGit2 className="w-5 h-5 text-teal-700" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Sinkronisasi Nilai Rapot &amp; Database Absensi
                </h2>
                <p className="text-xs text-slate-500">
                  Menyimpan file JSON database dan laporan CSV bilangan bulat ke GitHub.
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-4">
              <p className="font-semibold text-slate-800">File yang disinkronkan:</p>
              <p className="font-mono-num">
                1. {folderPath || 'arsip-nilai'}/sinilai-database.json (absensi, nilai TP/SAS, formula)
              </p>
              <p className="font-mono-num">
                2. {folderPath || 'arsip-nilai'}/laporan-nilai-rapot.csv (rekap nilai akhir bulat &amp; R/T)
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleBackupToGitHub}
                disabled={!selectedRepoFullName || busyAction !== null}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <UploadCloud className="w-4 h-4" />
                {busyAction === 'backup' ? 'Mengirim ke GitHub...' : 'Simpan / Push ke GitHub'}
              </button>
              <button
                type="button"
                onClick={handleRestoreFromGitHub}
                disabled={!selectedRepoFullName || busyAction !== null}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                {busyAction === 'restore' ? 'Memulihkan...' : 'Pulihkan dari GitHub'}
              </button>
            </div>

            {backupResult && (
              <div className="border border-emerald-200 bg-emerald-50/70 rounded-lg p-4 space-y-2">
                <p className="text-xs font-semibold text-emerald-900">
                  Commit Tersimpan di Branch {backupResult.branch}
                </p>
                <div className="space-y-1.5">
                  {backupResult.files.map((f) => (
                    <div key={f.path} className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono-num text-slate-800 truncate">{f.path}</span>
                      {f.htmlUrl && (
                        <a
                          href={f.htmlUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-teal-700 hover:underline inline-flex items-center gap-1 shrink-0"
                        >
                          Commit {f.commitSha.slice(0, 7)}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
