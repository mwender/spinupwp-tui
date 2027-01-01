// Application shell: splash gating, global key routing, header/content/status layout.

import { useEffect, useState } from "react"
import { useKeyboard, useRenderer, useTerminalDimensions } from "@opentui/react"
import { ToastStack } from "./ToastStack.tsx"
import { theme } from "../lib/theme.ts"
import { useStore } from "./store.tsx"
import { Splash } from "./Splash.tsx"
import { Header } from "./Header.tsx"
import { HelpOverlay } from "./Help.tsx"
import { ExplainOverlay } from "./Explain.tsx"
import { Dashboard } from "./views/Dashboard.tsx"
import { Browser } from "./views/Browser.tsx"
import { Stacks } from "./views/Stacks.tsx"
import { Search } from "./views/Search.tsx"
import { Events } from "./views/Events.tsx"
import { Health } from "./views/Health.tsx"
import { SiteUpdate } from "./views/SiteUpdate.tsx"
import { BulkWpUpdate } from "./views/BulkWpUpdate.tsx"
import { HttpsToggle } from "./views/HttpsToggle.tsx"
import { PurgeCache } from "./views/PurgeCache.tsx"
import { AccountSlugPrompt } from "./views/AccountSlugPrompt.tsx"
import { SiteOffline } from "./views/SiteOffline.tsx"
import { SamuraiSetup } from "./views/SamuraiSetup.tsx"
import { SamuraiFix } from "./views/SamuraiFix.tsx"
import { ReleaseNotes } from "./views/ReleaseNotes.tsx"
import { GrantKey } from "./views/GrantKey.tsx"
import { SudoConnect } from "./views/SudoConnect.tsx"
import { DbBackup } from "./views/DbBackup.tsx"
import { DbSync } from "./views/DbSync.tsx"
import { EnableLocalSync } from "./views/EnableLocalSync.tsx"
import { MediaFallback } from "./views/MediaFallback.tsx"
import { ServerActions } from "./views/ServerActions.tsx"
import { NewServer } from "./views/NewServer.tsx"
import { VanityNewSite } from "./views/VanityNewSite.tsx"
import { CloneWizard } from "./views/CloneWizard.tsx"
import { LocalLinkOverlay } from "./views/LocalLink.tsx"
import { LocalSetupOverlay } from "./views/LocalSetup.tsx"
import { Discover } from "./views/Discover.tsx"
import { Forgotten } from "./views/Forgotten.tsx"
import { DnsInventory } from "./views/DnsInventory.tsx"
import { WpInventory } from "./views/WpInventory.tsx"
import { ProviderConnect } from "./views/ProviderConnect.tsx"
import { DnsRecords } from "./views/DnsRecords.tsx"
import { KumaSite } from "./views/KumaSite.tsx"
import { Accounts } from "./views/Accounts.tsx"
import { Modules } from "./views/Modules.tsx"
import { Reports } from "./views/Reports.tsx"
import { SentinelOverlay } from "./views/SentinelSetup.tsx"
import { BeaconSetup } from "./views/BeaconSetup.tsx"
import { SchedulerInstall } from "./views/SchedulerInstall.tsx"
import { HomeSync } from "./views/HomeSync.tsx"
import { HeartbeatSetup } from "./views/HeartbeatSetup.tsx"
import { ListenerSetup } from "./views/ListenerSetup.tsx"

const MIN_SPLASH_MS = 1200

export function App() {
  const store = useStore()
  const renderer = useRenderer()
  const { height } = useTerminalDimensions()
  const [splashDone, setSplashDone] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [showExplain, setShowExplain] = useState(false)
  const [showAccounts, setShowAccounts] = useState(false)

  // Enforce a minimum splash duration so the intro is visible even on fast loads.
  useEffect(() => {
    const id = setTimeout(() => setSplashDone(true), MIN_SPLASH_MS)
    return () => clearTimeout(id)
  }, [])

  // Keep views aware that a modal is open so they pause their own key handling.
  const overlayActive =
    showHelp ||
    showExplain ||
    showAccounts ||
    store.releaseNotesInfo !== null ||
    store.healthServer !== null ||
    store.wpInventorySite !== null ||
    store.phpUpgradeSite !== null ||
    store.bulkWpGroup !== null ||
    store.httpsToggleSite !== null ||
    store.purgeCacheSite !== null ||
    store.siteOfflineSite !== null ||
    store.samuraiSetupSite !== null ||
    store.samuraiFix !== null ||
    store.grantKeySite !== null ||
    store.sudoConnectServer !== null ||
    store.dbBackupSite !== null ||
    store.dbSyncSite !== null ||
    store.enableLocalSyncSite !== null ||
    store.mediaFallbackSite !== null ||
    store.serverActionsServer !== null ||
    store.newServerOpen ||
    store.vanityServer !== null ||
    store.cloneServer !== null ||
    store.localLinkSite !== null ||
    store.localSetupSite !== null ||
    store.discoverOpen ||
    store.forgottenOpen ||
    store.dnsInventoryServer !== null ||
    store.connectZoneTarget !== null ||
    store.dnsRecordsTarget !== null ||
    store.kumaSite !== null ||
    store.beaconSetupOpen ||
    store.schedulerInstallOpen ||
    store.sentinelOverlay !== null ||
    store.homeSyncOpen ||
    store.heartbeatSetupOpen ||
    store.listenerSetupOpen ||
    store.slugPrompt !== null
  useEffect(() => {
    store.setOverlayOpen(overlayActive)
  }, [overlayActive, store])

  function quit() {
    try {
      renderer.destroy?.()
    } catch {
      // ignore — we're exiting anyway
    }
    process.exit(0)
  }

  useKeyboard((key) => {
    // Ctrl+C always quits, even while typing.
    if (key.ctrl && key.name === "c") return quit()

    // Help/Explain must close even while a text field is focused (they can open
    // a beat BEFORE a view's input grabs focus — e.g. `4` then typing a name
    // containing `i` faster than Search mounts — and the inputMode gate below
    // would otherwise deadlock them open, since the overlay also deactivates the
    // view's own handler).
    if (showHelp) {
      if (key.name === "escape" || key.name === "q" || key.name === "?") setShowHelp(false)
      return
    }
    if (showExplain) {
      if (key.name === "escape" || key.name === "q" || key.name === "i") setShowExplain(false)
      return
    }

    // While a text field is focused, let it consume everything else.
    if (store.inputMode) return

    // The Accounts overlay owns the keyboard while open.
    if (showAccounts) return

    // The account-slug prompt (from `w`) owns the keyboard while open.
    if (store.slugPrompt) return

    // The release-notes overlay owns the keyboard while open (any key dismisses).
    if (store.releaseNotesInfo) return

    // The health overlay owns the keyboard while open (it handles Esc/q/r/h).
    if (store.healthServer) return

    // The plugins/themes overlay owns the keyboard while open.
    if (store.wpInventorySite) return

    // The PHP-upgrade overlay owns the keyboard while open.
    if (store.phpUpgradeSite) return

    // The bulk WordPress-update overlay owns the keyboard while open.
    if (store.bulkWpGroup) return

    // The HTTPS-toggle overlay owns the keyboard while open.
    if (store.httpsToggleSite) return

    // The purge-cache overlay owns the keyboard while open.
    if (store.purgeCacheSite) return

    // The take-site-offline overlay owns the keyboard while open.
    if (store.siteOfflineSite) return

    // The Samurai setup overlay owns the keyboard while open.
    if (store.samuraiSetupSite) return
    if (store.samuraiFix) return

    // The grant-SSH-key overlay owns the keyboard while open.
    if (store.grantKeySite) return

    // The connect-sudo overlay owns the keyboard while open.
    if (store.sudoConnectServer) return

    // The DB-backup overlay owns the keyboard while open.
    if (store.dbBackupSite) return

    // The DB-sync overlay owns the keyboard while open.
    if (store.dbSyncSite) return

    // The "enable local sync?" confirm overlay owns the keyboard while open.
    if (store.enableLocalSyncSite) return

    // The media-fallback overlay owns the keyboard while open.
    if (store.mediaFallbackSite) return

    // The server-actions overlay owns the keyboard while open.
    if (store.serverActionsServer) return

    // The new-server overlay owns the keyboard while open.
    if (store.newServerOpen) return

    // The vanity-site overlay owns the keyboard while open.
    if (store.vanityServer) return

    // The clone wizard owns the keyboard while open.
    if (store.cloneServer) return

    // The local-link overlay owns the keyboard while open.
    if (store.localLinkSite) return

    // The new-local-copy (clone/rsync) overlay owns the keyboard while open.
    if (store.localSetupSite) return

    // The discovery overlay owns the keyboard while open.
    if (store.discoverOpen) return

    // The "needs a local copy" report owns the keyboard while open.
    if (store.forgottenOpen) return

    // The DNS inventory overlay owns the keyboard while open.
    if (store.dnsInventoryServer) return

    // The provider-connect overlay owns the keyboard while open.
    if (store.connectZoneTarget) return

    // The DNS-records overlay owns the keyboard while open.
    if (store.dnsRecordsTarget) return

    // The site-monitoring (Uptime Kuma) overlay owns the keyboard while open.
    if (store.kumaSite) return

    // Beacon's guided setup (Modules tab) owns the keyboard while open.
    if (store.beaconSetupOpen) return
    if (store.schedulerInstallOpen) return
    if (store.sentinelOverlay) return
    if (store.homeSyncOpen) return
    if (store.heartbeatSetupOpen) return
    if (store.listenerSetupOpen) return

    // A (Shift+a): the Accounts overlay — the header advertises it from every tab.
    if (key.shift && key.name === "a") return setShowAccounts(true)

    switch (key.name) {
      case "q":
        return quit()
      case "1":
        return store.setRoute("dashboard")
      case "2":
        return store.setRoute("servers")
      case "3":
        return store.setRoute("stacks")
      case "4":
        return store.setRoute("search")
      case "5":
        return store.setRoute("events")
      case "6":
        return store.setRoute("modules")
      case "7":
        return store.setRoute("reports")
      case "r":
        // Reports reloads its own files.
        if (store.route === "reports") return
        return void store.refresh()
      case "?":
        return setShowHelp(true)
      case "i":
        return setShowExplain(true)
      case "/":
        if (store.route === "reports") return // finds a site within the tab
        return store.setRoute("search")
    }
  })

  // Splash until the minimum time has elapsed AND the first data load resolved.
  if (!splashDone || !store.ready) {
    const status = store.error
      ? "Trouble reaching SpinupWP — entering anyway…"
      : store.loading
        ? "Fetching your servers and sites…"
        : "Ready."
    return <Splash status={status} />
  }

  // Rows available to the content area: total minus the header (nav + subtitle =
  // 2 rows) and the error banner, when present. Each view renders its own status bar.
  const contentRows = Math.max(3, height - 2 - (store.error ? 1 : 0))

  return (
    <box style={{ width: "100%", height: "100%", flexDirection: "column", backgroundColor: theme.bg }}>
      <Header />
      {store.error && (
        <box style={{ height: 1, backgroundColor: theme.bad, paddingLeft: 1, paddingRight: 1, flexDirection: "row" }}>
          <text content={`⚠ ${store.error}  —  press r to retry`} fg={theme.bg} wrapMode="none" style={{ flexGrow: 1, flexShrink: 1 }} />
        </box>
      )}
      <box style={{ flexGrow: 1, flexDirection: "column" }}>
        {store.route === "dashboard" && <Dashboard rows={contentRows} />}
        {store.route === "servers" && <Browser rows={contentRows} />}
        {store.route === "stacks" && <Stacks rows={contentRows} />}
        {store.route === "search" && <Search rows={contentRows} />}
        {store.route === "events" && <Events rows={contentRows} />}
        {store.route === "modules" && <Modules rows={contentRows} />}
        {store.route === "reports" && <Reports rows={contentRows} />}
      </box>
      {showHelp && <HelpOverlay onClose={() => setShowHelp(false)} />}
      {showExplain && <ExplainOverlay route={store.route} />}
      {store.releaseNotesInfo && <ReleaseNotes />}
      {store.healthServer && <Health />}
      {store.wpInventorySite && <WpInventory />}
      {store.phpUpgradeSite && <SiteUpdate />}
      {store.bulkWpGroup && <BulkWpUpdate />}
      {store.httpsToggleSite && <HttpsToggle />}
      {store.purgeCacheSite && <PurgeCache />}
      {store.siteOfflineSite && <SiteOffline />}
      {store.samuraiSetupSite && <SamuraiSetup />}
      {store.samuraiFix && <SamuraiFix />}
      {store.grantKeySite && <GrantKey />}
      {store.sudoConnectServer && <SudoConnect />}
      {store.dbBackupSite && <DbBackup />}
      {store.dbSyncSite && <DbSync />}
      {store.enableLocalSyncSite && <EnableLocalSync />}
      {store.mediaFallbackSite && <MediaFallback />}
      {store.serverActionsServer && <ServerActions />}
      {store.newServerOpen && <NewServer />}
      {store.vanityServer && <VanityNewSite />}
      {store.cloneServer && <CloneWizard />}
      {store.localLinkSite && <LocalLinkOverlay />}
      {store.localSetupSite && <LocalSetupOverlay />}
      {store.discoverOpen && <Discover />}
      {store.forgottenOpen && <Forgotten />}
      {store.dnsInventoryServer && <DnsInventory />}
      {store.connectZoneTarget && <ProviderConnect />}
      {store.dnsRecordsTarget && <DnsRecords />}
      {store.kumaSite && <KumaSite />}
      {store.beaconSetupOpen && <BeaconSetup />}
      {store.schedulerInstallOpen && <SchedulerInstall />}
      {store.sentinelOverlay && <SentinelOverlay />}
      {store.homeSyncOpen && <HomeSync />}
      {store.heartbeatSetupOpen && <HeartbeatSetup />}
      {store.listenerSetupOpen && <ListenerSetup />}
      {showAccounts && <Accounts onClose={() => setShowAccounts(false)} />}
      {store.slugPrompt && <AccountSlugPrompt />}
      <ToastStack />
    </box>
  )
}
