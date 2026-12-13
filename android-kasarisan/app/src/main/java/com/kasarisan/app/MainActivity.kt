package com.kasarisan.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CompareArrows
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.GridView
import androidx.compose.material.icons.filled.Group
import androidx.compose.material.icons.filled.Mail
import androidx.compose.material.icons.filled.Message
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.PictureAsPdf
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.TableChart
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kasarisan.app.data.ArisanEngine
import com.kasarisan.app.data.ArisanPeriod
import com.kasarisan.app.data.ArisanStorage
import com.kasarisan.app.data.Member
import com.kasarisan.app.data.PeriodMemberEntry
import com.kasarisan.app.data.PersistedAppState
import com.kasarisan.app.ui.screens.InvitationScreen
import com.kasarisan.app.ui.screens.LedgerScreen
import com.kasarisan.app.ui.screens.MatrixScreen
import com.kasarisan.app.ui.screens.MembersScreen
import com.kasarisan.app.ui.screens.ReportScreen
import com.kasarisan.app.ui.screens.SheetsScreen
import com.kasarisan.app.ui.screens.WhatsAppScreen
import com.kasarisan.app.ui.theme.EmeraldPrimary
import com.kasarisan.app.ui.theme.KasArisanTheme
import com.kasarisan.app.ui.theme.SlateBg
import com.kasarisan.app.ui.theme.SlateMuted
import com.kasarisan.app.ui.theme.SlateText
import com.kasarisan.app.util.ReportGenerator
import kotlinx.coroutines.launch

enum class AppTab(val label: String) {
    LEDGER("Setoran"),
    MEMBERS("Anggota"),
    REPORT("Rekap"),
    WHATSAPP("WhatsApp"),
    INVITATION("Undangan"),
    MATRIX("Mulang-Naro"),
    SHEETS("Sheets")
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            KasArisanTheme {
                KasArisanApp()
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun KasArisanApp() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }

    var state by remember { mutableStateOf(ArisanStorage.load(context)) }
    var activeTab by remember { mutableStateOf(AppTab.LEDGER) }
    var moreMenuOpen by remember { mutableStateOf(false) }

    var showGroupNameDialog by remember { mutableStateOf(false) }
    var draftGroupName by remember { mutableStateOf(state.config.namaGrup) }

    var showTarifDialog by remember { mutableStateOf(false) }
    var draftKasAnggota by remember { mutableStateOf(state.config.kasAnggota.toString()) }
    var draftKasHost by remember { mutableStateOf(state.config.kasTuanRumah.toString()) }
    var draftAdminHost by remember { mutableStateOf(state.config.biayaAdminTuanRumah.toString()) }
    var draftNaroDasar by remember { mutableStateOf(state.config.setoranDasarNaro.toString()) }

    var showNewPeriodDialog by remember { mutableStateOf(false) }
    var newPeriodLabel by remember { mutableStateOf("Desember 2026") }
    var newPeriodDue by remember { mutableStateOf("2026-12-28T23:59") }
    var newPeriodHostId by remember { mutableStateOf(state.members.firstOrNull()?.id ?: "") }

    LaunchedEffect(state) {
        ArisanStorage.save(context, state)
    }

    fun showToast(msg: String) {
        scope.launch { snackbar.showSnackbar(msg) }
    }

    val activePeriod = state.periods.find { it.id == state.activePeriodId } ?: state.periods.last()
    val memberMap = state.members.associateBy { it.id }
    val activeHostName = memberMap[activePeriod.tuanRumahId]?.nama ?: "Tuan Rumah"

    val allRowsByPeriod = remember(state.periods, state.members, state.config) {
        state.periods.associate { p ->
            p.id to ArisanEngine.computePeriodRows(p, state.periods, state.members, state.config)
        }
    }
    val activeRows = allRowsByPeriod[activePeriod.id].orEmpty()
    val settlement = remember(activeRows, state.config) {
        ArisanEngine.computePeriodSettlement(activeRows, state.config)
    }
    val cumulativeKas = remember(allRowsByPeriod, state.config) {
        allRowsByPeriod.values.sumOf { rows ->
            ArisanEngine.computePeriodSettlement(rows, state.config).totalKasMasukPeriode
        }
    }
    val (pairs, balances) = remember(state.periods, state.members, state.config) {
        ArisanEngine.computeMulangNaroPairs(state.periods, state.members, state.config)
    }

    Scaffold(
        containerColor = SlateBg,
        snackbarHost = { SnackbarHost(snackbar) },
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Color.White),
                title = {
                    Column {
                        Text(state.config.namaGrup, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = SlateText)
                        Text("Bulan ke-${activePeriod.periodeKe} · ${activePeriod.bulanLabel}", fontSize = 12.sp, color = SlateMuted)
                    }
                },
                actions = {
                    IconButton(onClick = {
                        draftGroupName = state.config.namaGrup
                        showGroupNameDialog = true
                    }) {
                        Icon(Icons.Default.Edit, contentDescription = "Edit Nama Grup", tint = SlateText)
                    }
                    IconButton(onClick = {
                        draftKasAnggota = state.config.kasAnggota.toString()
                        draftKasHost = state.config.kasTuanRumah.toString()
                        draftAdminHost = state.config.biayaAdminTuanRumah.toString()
                        draftNaroDasar = state.config.setoranDasarNaro.toString()
                        showTarifDialog = true
                    }) {
                        Icon(Icons.Default.Settings, contentDescription = "Pengaturan Tarif", tint = SlateText)
                    }
                    Box {
                        IconButton(onClick = { moreMenuOpen = true }) {
                            Icon(Icons.Default.MoreVert, contentDescription = "Menu Lainnya", tint = SlateText)
                        }
                        DropdownMenu(expanded = moreMenuOpen, onDismissRequest = { moreMenuOpen = false }) {
                            DropdownMenuItem(
                                text = { Text("Surat Undangan") },
                                leadingIcon = { Icon(Icons.Default.Mail, contentDescription = null) },
                                onClick = { activeTab = AppTab.INVITATION; moreMenuOpen = false }
                            )
                            DropdownMenuItem(
                                text = { Text("Matriks Mulang-Naro") },
                                leadingIcon = { Icon(Icons.Default.CompareArrows, contentDescription = null) },
                                onClick = { activeTab = AppTab.MATRIX; moreMenuOpen = false }
                            )
                            DropdownMenuItem(
                                text = { Text("Google Sheets") },
                                leadingIcon = { Icon(Icons.Default.TableChart, contentDescription = null) },
                                onClick = { activeTab = AppTab.SHEETS; moreMenuOpen = false }
                            )
                        }
                    }
                }
            )
        },
        bottomBar = {
            NavigationBar(containerColor = Color.White) {
                listOf(
                    Triple(AppTab.LEDGER, "Setoran", Icons.Default.GridView),
                    Triple(AppTab.MEMBERS, "Anggota", Icons.Default.Group),
                    Triple(AppTab.WHATSAPP, "WhatsApp", Icons.Default.Message),
                    Triple(AppTab.REPORT, "Rekap", Icons.Default.PictureAsPdf)
                ).forEach { (tab, label, icon) ->
                    NavigationBarItem(
                        selected = activeTab == tab,
                        onClick = { activeTab = tab },
                        icon = { Icon(icon, contentDescription = label) },
                        label = { Text(label, fontSize = 11.sp) }
                    )
                }
            }
        }
    ) { padding ->
        Box(modifier = Modifier.fillMaxSize().padding(padding)) {
            when (activeTab) {
                AppTab.LEDGER -> LedgerScreen(
                    config = state.config,
                    activePeriod = activePeriod,
                    periods = state.periods,
                    members = state.members,
                    rows = activeRows,
                    hostName = activeHostName,
                    settlement = settlement,
                    cumulativeKas = cumulativeKas,
                    onSelectPeriod = { id -> state = state.copy(activePeriodId = id) },
                    onChangeHost = { newHostId ->
                        state = state.copy(
                            periods = state.periods.map {
                                if (it.id == activePeriod.id) it.copy(tuanRumahId = newHostId) else it
                            }
                        )
                        showToast("Tuan Rumah diperbarui. Namanya otomatis keluar dari daftar setoran.")
                    },
                    onOpenNewPeriod = {
                        newPeriodHostId = state.members.firstOrNull()?.id ?: ""
                        showNewPeriodDialog = true
                    },
                    onTogglePaid = { memberId ->
                        state = state.copy(
                            periods = state.periods.map { p ->
                                if (p.id != activePeriod.id) p
                                else {
                                    val curr = p.entries[memberId] ?: PeriodMemberEntry()
                                    val updated = curr.copy(paid = !curr.paid)
                                    p.copy(entries = p.entries + (memberId to updated))
                                }
                            }
                        )
                    },
                    onUpdateNaroNominal = { memberId, amount ->
                        state = state.copy(
                            periods = state.periods.map { p ->
                                if (p.id != activePeriod.id) p
                                else {
                                    val curr = p.entries[memberId] ?: PeriodMemberEntry()
                                    p.copy(entries = p.entries + (memberId to curr.copy(naroNominal = amount)))
                                }
                            }
                        )
                    },
                    onSendWaReminder = { row ->
                        val msg = ArisanEngine.buildWhatsAppMessage(row, activePeriod, activeHostName, state.config)
                        ReportGenerator.openWhatsAppChat(context, row.member.whatsapp, msg)
                    }
                )

                AppTab.MEMBERS -> MembersScreen(
                    members = state.members,
                    balances = balances,
                    onCreateMember = { nama, wa, urutan, aktif ->
                        val m = Member("m_${System.currentTimeMillis()}", nama, wa, urutan, aktif)
                        state = state.copy(members = (state.members + m).sortedBy { it.urutan })
                        showToast("Anggota $nama ditambahkan.")
                    },
                    onUpdateMember = { id, nama, wa, urutan, aktif ->
                        state = state.copy(
                            members = state.members.map {
                                if (it.id == id) it.copy(nama = nama, whatsapp = wa, urutan = urutan, aktif = aktif) else it
                            }.sortedBy { it.urutan }
                        )
                        showToast("Data anggota diperbarui.")
                    },
                    onToggleActive = { id ->
                        state = state.copy(
                            members = state.members.map { if (it.id == id) it.copy(aktif = !it.aktif) else it }
                        )
                    },
                    onDeleteMember = { id ->
                        state = state.copy(members = state.members.filterNot { it.id == id })
                        showToast("Anggota dihapus.")
                    }
                )

                AppTab.REPORT -> ReportScreen(
                    config = state.config,
                    activePeriod = activePeriod,
                    periods = state.periods,
                    allRowsByPeriod = allRowsByPeriod,
                    members = state.members,
                    cumulativeKas = cumulativeKas,
                    onSelectPeriod = { id -> state = state.copy(activePeriodId = id) },
                    onOpenNewPeriod = { showNewPeriodDialog = true },
                    onUpdatePeriod = { id, ke, label, hostId, due ->
                        state = state.copy(
                            periods = state.periods.map {
                                if (it.id == id) it.copy(periodeKe = ke, bulanLabel = label, tuanRumahId = hostId, jatuhTempo = due) else it
                            }.sortedBy { it.periodeKe }
                        )
                        showToast("Periode $label diperbarui.")
                    },
                    onDeletePeriod = { id ->
                        val remaining = state.periods.filterNot { it.id == id }
                        if (remaining.isNotEmpty()) {
                            state = state.copy(
                                periods = remaining,
                                activePeriodId = if (state.activePeriodId == id) remaining.last().id else state.activePeriodId
                            )
                            showToast("Periode dihapus.")
                        }
                    }
                )

                AppTab.WHATSAPP -> WhatsAppScreen(
                    period = activePeriod,
                    rows = activeRows,
                    hostName = activeHostName,
                    hostMember = memberMap[activePeriod.tuanRumahId],
                    config = state.config,
                    settlement = settlement,
                    onMarkWaSent = { memberId ->
                        state = state.copy(
                            periods = state.periods.map { p ->
                                if (p.id != activePeriod.id) p
                                else {
                                    val curr = p.entries[memberId] ?: PeriodMemberEntry()
                                    p.copy(entries = p.entries + (memberId to curr.copy(waLastSentAt = "sent")))
                                }
                            }
                        )
                    }
                )

                AppTab.INVITATION -> InvitationScreen(
                    data = state.invitation,
                    activePeriod = activePeriod,
                    hostName = activeHostName,
                    onChange = { inv -> state = state.copy(invitation = inv) }
                )

                AppTab.MATRIX -> MatrixScreen(pairs = pairs, balances = balances)

                AppTab.SHEETS -> SheetsScreen(
                    config = state.config,
                    activePeriod = activePeriod,
                    rows = activeRows,
                    hostName = activeHostName,
                    sheetMeta = state.sheetMeta,
                    onUpdateSheetMeta = { meta -> state = state.copy(sheetMeta = meta) }
                )
            }
        }
    }

    if (showGroupNameDialog) {
        AlertDialog(
            onDismissRequest = { showGroupNameDialog = false },
            title = { Text("Edit Nama Grup Arisan") },
            text = {
                OutlinedTextField(
                    value = draftGroupName,
                    onValueChange = { draftGroupName = it },
                    label = { Text("Nama Grup Arisan") },
                    modifier = Modifier.fillMaxWidth()
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        val trimmed = draftGroupName.trim()
                        if (trimmed.isNotBlank()) {
                            state = state.copy(
                                config = state.config.copy(namaGrup = trimmed),
                                invitation = state.invitation.copy(kopJudul = trimmed.uppercase())
                            )
                            showGroupNameDialog = false
                            showToast("Nama grup diperbarui.")
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary)
                ) { Text("Simpan") }
            },
            dismissButton = {
                TextButton(onClick = { showGroupNameDialog = false }) { Text("Batal") }
            }
        )
    }

    if (showTarifDialog) {
        AlertDialog(
            onDismissRequest = { showTarifDialog = false },
            title = { Text("Pengaturan Tarif Kas & Admin") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = draftKasAnggota, onValueChange = { draftKasAnggota = it.filter(Char::isDigit) }, label = { Text("Kas Anggota (Rp)") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number))
                    OutlinedTextField(value = draftKasHost, onValueChange = { draftKasHost = it.filter(Char::isDigit) }, label = { Text("Kas Tuan Rumah (Rp)") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number))
                    OutlinedTextField(value = draftAdminHost, onValueChange = { draftAdminHost = it.filter(Char::isDigit) }, label = { Text("Admin Tuan Rumah (Rp)") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number))
                    OutlinedTextField(value = draftNaroDasar, onValueChange = { draftNaroDasar = it.filter(Char::isDigit) }, label = { Text("Default Naro Baru (Rp)") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number))
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        state = state.copy(
                            config = state.config.copy(
                                kasAnggota = draftKasAnggota.toLongOrNull() ?: state.config.kasAnggota,
                                kasTuanRumah = draftKasHost.toLongOrNull() ?: state.config.kasTuanRumah,
                                biayaAdminTuanRumah = draftAdminHost.toLongOrNull() ?: state.config.biayaAdminTuanRumah,
                                setoranDasarNaro = draftNaroDasar.toLongOrNull() ?: state.config.setoranDasarNaro
                            )
                        )
                        showTarifDialog = false
                        showToast("Pengaturan tarif disimpan.")
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary)
                ) { Text("Simpan") }
            },
            dismissButton = {
                TextButton(onClick = { showTarifDialog = false }) { Text("Batal") }
            }
        )
    }

    if (showNewPeriodDialog) {
        AlertDialog(
            onDismissRequest = { showNewPeriodDialog = false },
            title = { Text("Buka Periode Arisan Baru") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = newPeriodLabel, onValueChange = { newPeriodLabel = it }, label = { Text("Label Bulan") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = newPeriodDue, onValueChange = { newPeriodDue = it }, label = { Text("Jatuh Tempo (YYYY-MM-DDTHH:mm)") }, modifier = Modifier.fillMaxWidth())
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val nextKe = (state.periods.maxOfOrNull { it.periodeKe } ?: 0) + 1
                        val newId = "p_${System.currentTimeMillis()}"
                        val created = ArisanPeriod(
                            id = newId,
                            periodeKe = nextKe,
                            bulanLabel = newPeriodLabel.trim().ifBlank { "Periode $nextKe" },
                            tuanRumahId = newPeriodHostId.ifBlank { state.members.first().id },
                            jatuhTempo = newPeriodDue.trim()
                        )
                        state = state.copy(
                            periods = (state.periods + created).sortedBy { it.periodeKe },
                            activePeriodId = newId,
                            invitation = state.invitation.copy(
                                nomorUrut = state.invitation.nomorUrut + 1,
                                kodeRomawi = ArisanEngine.toRomanNumeral(nextKe)
                            )
                        )
                        showNewPeriodDialog = false
                        showToast("Periode ${created.bulanLabel} dibuat.")
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary)
                ) { Text("Buat") }
            },
            dismissButton = {
                TextButton(onClick = { showNewPeriodDialog = false }) { Text("Batal") }
            }
        )
    }
}
