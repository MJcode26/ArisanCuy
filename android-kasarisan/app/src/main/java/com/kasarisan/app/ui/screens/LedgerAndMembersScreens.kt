package com.kasarisan.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Send
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kasarisan.app.data.ArisanConfig
import com.kasarisan.app.data.ArisanEngine
import com.kasarisan.app.data.ArisanPeriod
import com.kasarisan.app.data.ComputedLedgerRow
import com.kasarisan.app.data.Member
import com.kasarisan.app.data.MemberDebtBalance
import com.kasarisan.app.data.MulangNaroMode
import com.kasarisan.app.data.PeriodSettlementSummary
import com.kasarisan.app.ui.theme.AmberBg
import com.kasarisan.app.ui.theme.AmberText
import com.kasarisan.app.ui.theme.EmeraldDark
import com.kasarisan.app.ui.theme.EmeraldLightBg
import com.kasarisan.app.ui.theme.EmeraldPrimary
import com.kasarisan.app.ui.theme.RedDanger
import com.kasarisan.app.ui.theme.SlateBorder
import com.kasarisan.app.ui.theme.SlateMuted
import com.kasarisan.app.ui.theme.SlateText

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LedgerScreen(
    config: ArisanConfig,
    activePeriod: ArisanPeriod,
    periods: List<ArisanPeriod>,
    members: List<Member>,
    rows: List<ComputedLedgerRow>,
    hostName: String,
    settlement: PeriodSettlementSummary,
    cumulativeKas: Long,
    onSelectPeriod: (String) -> Unit,
    onChangeHost: (String) -> Unit,
    onOpenNewPeriod: () -> Unit,
    onTogglePaid: (String) -> Unit,
    onUpdateNaroNominal: (String, Long) -> Unit,
    onSendWaReminder: (ComputedLedgerRow) -> Unit
) {
    var periodExpanded by remember { mutableStateOf(false) }
    var hostExpanded by remember { mutableStateOf(false) }
    var editNaroRow by remember { mutableStateOf<ComputedLedgerRow?>(null) }
    var draftNaroAmount by remember { mutableStateOf("") }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Period & Host Selector Card
        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = Color.White),
                border = BorderStroke(1.dp, SlateBorder),
                shape = RoundedCornerShape(12.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Kontrol Periode & Tuan Rumah", fontWeight = FontWeight.Bold, fontSize = 15.sp, color = SlateText)
                        OutlinedButton(onClick = onOpenNewPeriod, contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)) {
                            Icon(Icons.Default.Add, contentDescription = null, tint = EmeraldPrimary)
                            Spacer(Modifier.width(4.dp))
                            Text("Periode Baru", fontSize = 12.sp, color = EmeraldPrimary)
                        }
                    }

                    ExposedDropdownMenuBox(
                        expanded = periodExpanded,
                        onExpandedChange = { periodExpanded = it }
                    ) {
                        OutlinedTextField(
                            value = "Bulan ${activePeriod.periodeKe} — ${activePeriod.bulanLabel}",
                            onValueChange = {},
                            readOnly = true,
                            label = { Text("Periode Arisan") },
                            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = periodExpanded) },
                            modifier = Modifier
                                .fillMaxWidth()
                                .menuAnchor(MenuAnchorType.PrimaryNotEditable)
                        )
                        ExposedDropdownMenu(expanded = periodExpanded, onDismissRequest = { periodExpanded = false }) {
                            periods.sortedBy { it.periodeKe }.forEach { p ->
                                DropdownMenuItem(
                                    text = { Text("Bulan ${p.periodeKe} — ${p.bulanLabel}") },
                                    onClick = {
                                        onSelectPeriod(p.id)
                                        periodExpanded = false
                                    }
                                )
                            }
                        }
                    }

                    ExposedDropdownMenuBox(
                        expanded = hostExpanded,
                        onExpandedChange = { hostExpanded = it }
                    ) {
                        OutlinedTextField(
                            value = hostName,
                            onValueChange = {},
                            readOnly = true,
                            label = { Text("Tuan Rumah (Otomatis Keluar dari Daftar Setoran)") },
                            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = hostExpanded) },
                            modifier = Modifier
                                .fillMaxWidth()
                                .menuAnchor(MenuAnchorType.PrimaryNotEditable)
                        )
                        ExposedDropdownMenu(expanded = hostExpanded, onDismissRequest = { hostExpanded = false }) {
                            members.sortedBy { it.urutan }.forEach { m ->
                                DropdownMenuItem(
                                    text = { Text(m.nama) },
                                    onClick = {
                                        onChangeHost(m.id)
                                        hostExpanded = false
                                    }
                                )
                            }
                        }
                    }

                    Card(
                        colors = CardDefaults.cardColors(containerColor = EmeraldLightBg),
                        border = BorderStroke(1.dp, EmeraldPrimary.copy(alpha = 0.25f))
                    ) {
                        Text(
                            text = "Tuan Rumah ($hostName) otomatis tidak masuk daftar setoran. Kas Anggota (${ArisanEngine.formatRupiah(config.kasAnggota)}), Kas Tuan Rumah (${ArisanEngine.formatRupiah(config.kasTuanRumah)}), dan Biaya Admin (${ArisanEngine.formatRupiah(config.biayaAdminTuanRumah)}) dipotong langsung dari dana setoran.",
                            fontSize = 12.sp,
                            color = EmeraldDark,
                            modifier = Modifier.padding(12.dp)
                        )
                    }
                }
            }
        }

        // 2x2 KPI Summary Grid
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    KpiCard(
                        label = "Setoran Bruto Masuk",
                        value = ArisanEngine.formatRupiah(settlement.totalSetoranBrutoPaid),
                        sub = "Target: ${ArisanEngine.formatRupiah(settlement.totalSetoranBrutoTarget)}",
                        valueColor = SlateText,
                        modifier = Modifier.weight(1f)
                    )
                    KpiCard(
                        label = "Potongan Kas & Admin",
                        value = "-${ArisanEngine.formatRupiah(settlement.totalPotonganTuanRumah)}",
                        sub = "Kas Host + Admin",
                        valueColor = AmberText,
                        modifier = Modifier.weight(1f)
                    )
                }
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    KpiCard(
                        label = "Dana Bersih Tuan Rumah",
                        value = ArisanEngine.formatRupiah(settlement.danaBersihTuanRumahPaid),
                        sub = "Estimasi: ${ArisanEngine.formatRupiah(settlement.danaBersihTuanRumahTarget)}",
                        valueColor = EmeraldPrimary,
                        modifier = Modifier.weight(1f)
                    )
                    KpiCard(
                        label = "Saldo Kas Total",
                        value = ArisanEngine.formatRupiah(cumulativeKas),
                        sub = "Periode ini: ${ArisanEngine.formatRupiah(settlement.totalKasMasukPeriode)}",
                        valueColor = SlateText,
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        item {
            val paidCount = rows.count { it.paid }
            Text(
                text = "Daftar Setoran Penyetor ($paidCount/${rows.size} Lunas)",
                fontWeight = FontWeight.Bold,
                fontSize = 15.sp,
                color = SlateText,
                modifier = Modifier.padding(top = 4.dp)
            )
        }

        items(rows, key = { it.member.id }) { row ->
            Card(
                colors = CardDefaults.cardColors(containerColor = Color.White),
                border = BorderStroke(1.dp, if (row.paid) EmeraldPrimary.copy(alpha = 0.4f) else SlateBorder),
                shape = RoundedCornerShape(12.dp)
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(row.member.nama, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = SlateText)
                            Text(
                                text = row.modeLabel,
                                fontSize = 12.sp,
                                color = if (row.mode == MulangNaroMode.MULANG) AmberText else SlateMuted
                            )
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Checkbox(
                                checked = row.paid,
                                onCheckedChange = { onTogglePaid(row.member.id) }
                            )
                            Text(
                                text = if (row.paid) "Lunas" else "Belum",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (row.paid) EmeraldPrimary else AmberText
                            )
                        }
                    }

                    HorizontalDivider(color = SlateBorder)

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = "Setoran: ${ArisanEngine.formatRupiah(row.nominalSetoran)} · Kas: ${ArisanEngine.formatRupiah(row.nominalKas)}",
                                fontSize = 12.sp,
                                color = SlateMuted
                            )
                            Text(
                                text = "Total: ${ArisanEngine.formatRupiah(row.totalTagihan)}",
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace,
                                color = SlateText
                            )
                        }

                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            if (row.mode == MulangNaroMode.NARO) {
                                OutlinedButton(
                                    onClick = {
                                        editNaroRow = row
                                        draftNaroAmount = row.nominalSetoran.toString()
                                    },
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
                                ) {
                                    Icon(Icons.Default.Edit, contentDescription = null, tint = SlateText)
                                    Spacer(Modifier.width(4.dp))
                                    Text("Naro", fontSize = 12.sp)
                                }
                            }
                            Button(
                                onClick = { onSendWaReminder(row) },
                                colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary),
                                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
                            ) {
                                Icon(Icons.Default.Send, contentDescription = null)
                                Spacer(Modifier.width(4.dp))
                                Text("WA", fontSize = 12.sp)
                            }
                        }
                    }
                }
            }
        }
    }

    if (editNaroRow != null) {
        AlertDialog(
            onDismissRequest = { editNaroRow = null },
            title = { Text("Ubah Nominal Naro") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Anggota: ${editNaroRow!!.member.nama}", fontSize = 13.sp, color = SlateMuted)
                    OutlinedTextField(
                        value = draftNaroAmount,
                        onValueChange = { draftNaroAmount = it.filter { ch -> ch.isDigit() } },
                        label = { Text("Nominal Setoran Naro (Rp)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val parsed = draftNaroAmount.toLongOrNull()
                        if (parsed != null && parsed >= 0) {
                            onUpdateNaroNominal(editNaroRow!!.member.id, parsed)
                            editNaroRow = null
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary)
                ) { Text("Simpan") }
            },
            dismissButton = {
                TextButton(onClick = { editNaroRow = null }) { Text("Batal") }
            }
        )
    }
}

@Composable
private fun KpiCard(
    label: String,
    value: String,
    sub: String,
    valueColor: Color,
    modifier: Modifier = Modifier
) {
    Card(
        modifier = modifier,
        colors = CardDefaults.cardColors(containerColor = Color.White),
        border = BorderStroke(1.dp, SlateBorder),
        shape = RoundedCornerShape(12.dp)
    ) {
        Column(modifier = Modifier.padding(12.dp)) {
            Text(label, fontSize = 11.sp, color = SlateMuted)
            Spacer(Modifier.height(4.dp))
            Text(value, fontSize = 16.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, color = valueColor)
            Spacer(Modifier.height(2.dp))
            Text(sub, fontSize = 11.sp, color = SlateMuted)
        }
    }
}

@Composable
fun MembersScreen(
    members: List<Member>,
    balances: List<MemberDebtBalance>,
    onCreateMember: (String, String, Int, Boolean) -> Unit,
    onUpdateMember: (String, String, String, Int, Boolean) -> Unit,
    onToggleActive: (String) -> Unit,
    onDeleteMember: (String) -> Unit
) {
    var search by remember { mutableStateOf("") }
    var filter by remember { mutableStateOf("all") } // all, active, inactive
    var modalOpen by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf<Member?>(null) }
    var nama by remember { mutableStateOf("") }
    var wa by remember { mutableStateOf("") }
    var urutan by remember { mutableStateOf("1") }
    var aktif by remember { mutableStateOf(true) }
    var deleteCandidate by remember { mutableStateOf<Member?>(null) }

    val balanceMap = balances.associateBy { it.member.id }
    val filtered = members.sortedBy { it.urutan }.filter { m ->
        val matchesQ = search.isBlank() || m.nama.contains(search, ignoreCase = true) || m.whatsapp.contains(search)
        val matchesFilter = when (filter) {
            "active" -> m.aktif
            "inactive" -> !m.aktif
            else -> true
        }
        matchesQ && matchesFilter
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = Color.White),
                border = BorderStroke(1.dp, SlateBorder),
                shape = RoundedCornerShape(12.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text("Manajemen Anggota (${members.size})", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                            Text("Tambah, edit, nonaktifkan, atau hapus anggota", fontSize = 12.sp, color = SlateMuted)
                        }
                        Button(
                            onClick = {
                                editing = null
                                nama = ""
                                wa = ""
                                urutan = ((members.maxOfOrNull { it.urutan } ?: 0) + 1).toString()
                                aktif = true
                                modalOpen = true
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary)
                        ) {
                            Icon(Icons.Default.Add, contentDescription = null)
                            Spacer(Modifier.width(4.dp))
                            Text("Tambah")
                        }
                    }

                    OutlinedTextField(
                        value = search,
                        onValueChange = { search = it },
                        label = { Text("Cari nama atau nomor WhatsApp") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(selected = filter == "all", onClick = { filter = "all" }, label = { Text("Semua (${members.size})") })
                        FilterChip(selected = filter == "active", onClick = { filter = "active" }, label = { Text("Aktif (${members.count { it.aktif }})") })
                        FilterChip(selected = filter == "inactive", onClick = { filter = "inactive" }, label = { Text("Nonaktif (${members.count { !it.aktif }})") })
                    }
                }
            }
        }

        items(filtered, key = { it.id }) { m ->
            val info = balanceMap[m.id]
            Card(
                colors = CardDefaults.cardColors(containerColor = Color.White),
                border = BorderStroke(1.dp, SlateBorder),
                shape = RoundedCornerShape(12.dp)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text("#${m.urutan.toString().padStart(2, '0')} · ${m.nama}", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        Text("+${m.whatsapp}", fontFamily = FontFamily.Monospace, fontSize = 12.sp, color = SlateMuted)
                        Text(
                            text = if (info?.alreadyHosted == true) "Sudah Tuan Rumah (${info.hostedPeriodLabel})" else "Menunggu Giliran",
                            fontSize = 11.sp,
                            color = if (info?.alreadyHosted == true) EmeraldPrimary else SlateMuted
                        )
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Switch(checked = m.aktif, onCheckedChange = { onToggleActive(m.id) })
                        IconButton(onClick = {
                            editing = m
                            nama = m.nama
                            wa = m.whatsapp
                            urutan = m.urutan.toString()
                            aktif = m.aktif
                            modalOpen = true
                        }) {
                            Icon(Icons.Default.Edit, contentDescription = "Edit", tint = SlateText)
                        }
                        IconButton(
                            enabled = members.size > 2,
                            onClick = { deleteCandidate = m }
                        ) {
                            Icon(
                                Icons.Default.Delete,
                                contentDescription = "Hapus",
                                tint = if (members.size > 2) RedDanger else SlateBorder
                            )
                        }
                    }
                }
            }
        }
    }

    if (modalOpen) {
        AlertDialog(
            onDismissRequest = { modalOpen = false },
            title = { Text(if (editing == null) "Tambah Anggota Baru" else "Edit Data Anggota") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(value = nama, onValueChange = { nama = it }, label = { Text("Nama Lengkap") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(
                        value = wa,
                        onValueChange = { wa = it },
                        label = { Text("No. WhatsApp (08xxx / 628xxx)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = urutan,
                        onValueChange = { urutan = it.filter { c -> c.isDigit() } },
                        label = { Text("Nomor Urut Giliran") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(checked = aktif, onCheckedChange = { aktif = it })
                        Text("Anggota Aktif")
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val n = nama.trim()
                        val w = ArisanEngine.normalizeWhatsapp(wa)
                        val u = urutan.toIntOrNull()?.coerceAtLeast(1) ?: 1
                        if (n.isNotBlank() && w.length >= 9) {
                            if (editing == null) {
                                onCreateMember(n, w, u, aktif)
                            } else {
                                onUpdateMember(editing!!.id, n, w, u, aktif)
                            }
                            modalOpen = false
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary)
                ) { Text("Simpan") }
            },
            dismissButton = {
                TextButton(onClick = { modalOpen = false }) { Text("Batal") }
            }
        )
    }

    if (deleteCandidate != null) {
        AlertDialog(
            onDismissRequest = { deleteCandidate = null },
            title = { Text("Hapus ${deleteCandidate!!.nama}?") },
            text = { Text("Anggota akan dihapus permanen dari daftar arisan.") },
            confirmButton = {
                Button(
                    onClick = {
                        onDeleteMember(deleteCandidate!!.id)
                        deleteCandidate = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = RedDanger)
                ) { Text("Hapus") }
            },
            dismissButton = {
                TextButton(onClick = { deleteCandidate = null }) { Text("Batal") }
            }
        )
    }
}
