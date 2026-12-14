package com.poralekha.app

import android.app.Application
import com.poralekha.app.data.local.PoralekhaDatabase
import com.poralekha.app.data.remote.AndroidApiKeyHeaders
import com.poralekha.app.data.remote.FirebaseAuthClient
import com.poralekha.app.data.remote.FirestoreRestClient
import com.poralekha.app.data.repository.PoralekhaRepository
import com.poralekha.app.data.sync.NetworkMonitor
import com.poralekha.app.data.sync.SyncWorker
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

class PoralekhaApplication : Application() {
    private val appScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    lateinit var database: PoralekhaDatabase
        private set
    lateinit var networkMonitor: NetworkMonitor
        private set
    lateinit var repository: PoralekhaRepository
        private set

    override fun onCreate() {
        super.onCreate()
        AndroidApiKeyHeaders.init(this)
        database = PoralekhaDatabase.getInstance(this)
        networkMonitor = NetworkMonitor(this)
        repository = PoralekhaRepository(
            dao = database.dao(),
            remote = FirestoreRestClient(),
            authClient = FirebaseAuthClient(),
            networkMonitor = networkMonitor
        )

        // Schedule periodic background sync when connected
        SyncWorker.schedule(this)

        // Automatically sync content & user progress whenever internet is available or reconnects
        // Delay slightly on startup so first Compose frame renders smoothly at 60/120fps
        appScope.launch {
            delay(1500)
            networkMonitor.isOnline
                .collect { online ->
                    if (online) {
                        launch { repository.refreshSessionAndSyncOnStartup() }
                        repository.syncIfChanged()
                    }
                }
        }
    }
}
