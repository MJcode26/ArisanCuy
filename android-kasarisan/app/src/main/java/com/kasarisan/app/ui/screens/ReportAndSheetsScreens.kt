package com.kasarisan.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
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
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Send
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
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
import com.kasarisan.app.data.SheetSyncMeta
import com.kasarisan.app.ui.theme.EmeraldLightBg
import com.kasarisan.app.ui.theme.EmeraldPrimary
import com.kasarisan.app.ui.theme.RedDanger
import com.kasarisan.app.ui.theme.SlateBorder
import com.kasarisan.app.ui.theme.SlateMuted
import com.kasarisan.app.ui.theme.SlateText
import com.kasarisan.app.util.GoogleSheetsClient
import com.kasarisan.app.util.ReportGenerator
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReportScreen(
    config: ArisanConfig,
    activePeriod: ArisanPeriod,
    periods: List<ArisanPeriod>,
    allRowsByPeriod: Map<String, List<ComputedLedgerRow>>,
    members: List<Member>,
    cumulativeKas: Long,
    onSelectPeriod: (String) -> Unit,
    onOpenNewPeriod: () -> Unit,
    onUpdatePeriod: (String, Int, String, String, String) -> Unit,
    onDeletePeriod: (String) -> Unit
) {
    val context = LocalContext.current
    val memberMap = members.associateBy { it.id }
    val activeRows = allRowsByPeriod[activePeriod.id].orEmpty()
    val activeHostName = memberMap[activePeriod.tuanRumahId]?.nama ?: "Tuan Rumah"

    val reportBitmap = remember(config, activePeriod, activeRows, activeHostName, cumulativeKas) {
        ReportGenerator.renderReportBitmap(config, activePeriod, activeRows, activeHostName, cumulativeKas)
    }

    var editingPeriod by remember { mutableStateOf<ArisanPeriod?>(null) }
    var editKe by remember { mutableStateOf("1") }
    var editBulan by remember { mutableStateOf("") }
    var editHostId by remember { mutableStateOf("") }
    var editDue by remember { mutableStateOf("") }
    var hostMenuOpen by remember { mutableStateOf(false) }
    var deleteTarget by remember { mutableStateOf<ArisanPeriod?>(null) }

    fun sendPeriodJpgToHostWa(target: ArisanPeriod) {
        val tRows = allRowsByPeriod[target.id].orEmpty()
        val tHost = memberMap[target.tuanRumahId]
        val tHostName = tHost?.nama ?: "Tuan Rumah"
        val settlement = ArisanEngine.computePeriodSettlement(tRows, config)
        val msg = ArisanEngine.buildHostSettlementWhatsAppMessage(tHostName, target, config, settlement)
        val bmp = ReportGenerator.renderReportBitmap(config, target, tRows, tHostName, cumulativeKas)
        val slug = target.bulanLabel.lowercase().replace(Regex("[^a-z0-9]+"), "-")
        val jpgFile = ReportGenerator.saveBitmapAsJpg(context, bmp, "Rekap-Arisan-$slug.jpg")
        ReportGenerator.shareFileToWhatsApp(context, jpgFile, "image/jpeg", msg)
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
                    Text("Rekap Laporan (${activePeriod.bulanLabel})", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    Button(
                        onClick = { sendPeriodJpgToHostWa(activePeriod) },
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Default.Send, contentDescription = null)
                        Spacer(Modifier.width(6.dp))
                        Text("Kirim JPG ke WhatsApp Tuan Rumah")
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = {
                                val slug = activePeriod.bulanLabel.lowercase().replace(Regex("[^a-z0-9]+"), "-")
                                val file = ReportGenerator.saveBitmapAsJpg(context, reportBitmap, "Rekap-Arisan-$slug.jpg")
                                ReportGenerator.shareFileToWhatsApp(context, file, "image/jpeg")
                            },
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Default.Download, contentDescription = null)
                            Spacer(Modifier.width(4.dp))
                            Text("Bagikan JPG", fontSize = 12.sp)
                        }
                        OutlinedButton(
                            onClick = {
                                val slug = activePeriod.bulanLabel.lowercase().replace(Regex("[^a-z0-9]+"), "-")
                                val file = ReportGenerator.saveBitmapAsPdf(context, reportBitmap, "Rekap-Arisan-$slug.pdf", landscape = true)
                                ReportGenerator.shareFileToWhatsApp(context, file, "application/pdf")
                            },
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Default.Download, contentDescription = null)
                            Spacer(Modifier.width(4.dp))
                            Text("Bagikan PDF", fontSize = 12.sp)
                        }
                    }
                }
            }
        }

        // Period List Section
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Daftar Periode Arisan (${periods.size})", fontWeight = FontWeight.Bold, fontSize = 15.sp)
                OutlinedButton(onClick = onOpenNewPeriod) {
                    Icon(Icons.Default.Add, contentDescription = null, tint = EmeraldPrimary)
                    Spacer(Modifier.width(4.dp))
                    Text("Tambah", fontSize = 12.sp, color = EmeraldPrimary)
                }
            }
        }

        items(periods.sortedBy { it.periodeKe }, key = { it.id }) { p ->
            val selected = p.id == activePeriod.id
            val pRows = allRowsByPeriod[p.id].orEmpty()
            val pPaid = pRows.count { it.paid }
            val pSettlement = ArisanEngine.computePeriodSettlement(pRows, config)
            val pHost = memberMap[p.tuanRumahId]?.nama ?: "Tuan Rumah"

            Card(
                colors = CardDefaults.cardColors(containerColor = if (selected) EmeraldLightBg else Color.White),
                border = BorderStroke(1.dp, if (selected) EmeraldPrimary else SlateBorder),
                shape = RoundedCornerShape(12.dp)
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("#${p.periodeKe.toString().padStart(2, '0')} · ${p.bulanLabel}", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                            Text("Tuan Rumah: $pHost · $pPaid/${pRows.size} lunas", fontSize = 12.sp, color = SlateMuted)
                            Text("Dana Bersih: ${ArisanEngine.formatRupiah(pSettlement.danaBersihTuanRumahPaid)}", fontSize = 12.sp, fontFamily = FontFamily.Monospace, color = EmeraldPrimary)
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            IconButton(onClick = { sendPeriodJpgToHostWa(p) }) {
                                Icon(Icons.Default.Send, contentDescription = "Kirim JPG WA", tint = EmeraldPrimary)
                            }
                            IconButton(onClick = {
                                editingPeriod = p
                                editKe = p.periodeKe.toString()
                                editBulan = p.bulanLabel
                                editHostId = p.tuanRumahId
                                editDue = p.jatuhTempo
                            }) {
                                Icon(Icons.Default.Edit, contentDescription = "Edit", tint = SlateText)
                            }
                            IconButton(
                                enabled = periods.size > 1,
                                onClick = { deleteTarget = p }
                            ) {
                                Icon(Icons.Default.Delete, contentDescription = "Hapus", tint = if (periods.size > 1) RedDanger else SlateBorder)
                            }
                        }
                    }

                    if (!selected) {
                        OutlinedButton(onClick = { onSelectPeriod(p.id) }, modifier = Modifier.fillMaxWidth()) {
                            Text("Lihat Pratinjau Rekap", fontSize = 12.sp)
                        }
                    }
                }
            }
        }

        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = Color.White),
                border = BorderStroke(1.dp, SlateBorder),
                shape = RoundedCornerShape(12.dp)
            ) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Text("Pratinjau Dokumen Rekap (${activePeriod.bulanLabel})", fontSize = 12.sp, color = SlateMuted)
                    Spacer(Modifier.height(8.dp))
                    Image(
                        bitmap = reportBitmap.asImageBitmap(),
                        contentDescription = "Pratinjau Rekap Laporan",
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }
    }

    if (editingPeriod != null) {
        AlertDialog(
            onDismissRequest = { editingPeriod = null },
            title = { Text("Edit Periode Arisan") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = editKe,
                        onValueChange = { editKe = it.filter { c -> c.isDigit() } },
                        label = { Text("Periode Ke-") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = editBulan,
                        onValueChange = { editBulan = it },
                        label = { Text("Label Bulan") },
                        modifier = Modifier.fillMaxWidth()
                    )
                    ExposedDropdownMenuBox(expanded = hostMenuOpen, onExpandedChange = { hostMenuOpen = it }) {
                        OutlinedTextField(
                            value = memberMap[editHostId]?.nama ?: "Pilih Tuan Rumah",
                            onValueChange = {},
                            readOnly = true,
                            label = { Text("Tuan Rumah") },
                            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = hostMenuOpen) },
                            modifier = Modifier.fillMaxWidth().menuAnchor(MenuAnchorType.PrimaryNotEditable)
                        )
                        ExposedDropdownMenu(expanded = hostMenuOpen, onDismissRequest = { hostMenuOpen = false }) {
                            members.forEach { m ->
                                DropdownMenuItem(
                                    text = { Text(m.nama) },
                                    onClick = {
                                        editHostId = m.id
                                        hostMenuOpen = false
                                    }
                                )
                            }
                        }
                    }
                    OutlinedTextField(
                        value = editDue,
                        onValueChange = { editDue = it },
                        label = { Text("Jatuh Tempo (YYYY-MM-DDTHH:mm)") },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val ke = editKe.toIntOrNull()?.coerceAtLeast(1) ?: 1
                        if (editBulan.isNotBlank() && editHostId.isNotBlank()) {
                            onUpdatePeriod(editingPeriod!!.id, ke, editBulan.trim(), editHostId, editDue.trim())
                            editingPeriod = null
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary)
                ) { Text("Simpan") }
            },
            dismissButton = {
                TextButton(onClick = { editingPeriod = null }) { Text("Batal") }
            }
        )
    }

    if (deleteTarget != null) {
        AlertDialog(
            onDismissRequest = { deleteTarget = null },
            title = { Text("Hapus Periode ${deleteTarget!!.bulanLabel}?") },
            text = { Text("Seluruh catatan setoran pada periode ini akan dihapus permanen.") },
            confirmButton = {
                Button(
                    onClick = {
                        onDeletePeriod(deleteTarget!!.id)
                        deleteTarget = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = RedDanger)
                ) { Text("Hapus") }
            },
            dismissButton = {
                TextButton(onClick = { deleteTarget = null }) { Text("Batal") }
            }
        )
    }
}

@Composable
fun SheetsScreen(
    config: ArisanConfig,
    activePeriod: ArisanPeriod,
    rows: List<ComputedLedgerRow>,
    hostName: String,
    sheetMeta: SheetSyncMeta,
    onUpdateSheetMeta: (SheetSyncMeta) -> Unit
) {
    val scope = rememberCoroutineScope()
    var accessToken by remember { mutableStateOf("") }
    var spreadsheetIdInput by remember { mutableStateOf(sheetMeta.spreadsheetId ?: "") }
    var statusMsg by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }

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
                    Text("Sinkronisasi Google Sheets API", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    Text(
                        "Hubungkan OAuth Access Token (atau integrasikan Credential Manager / Google Sign-In di Android Studio) untuk membuat dan menyinkronkan laporan ${activePeriod.bulanLabel} ke Google Sheets.",
                        fontSize = 12.sp,
                        color = SlateMuted
                    )
                    OutlinedTextField(
                        value = accessToken,
                        onValueChange = { accessToken = it },
                        label = { Text("OAuth Access Token (Bearer)") },
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = spreadsheetIdInput,
                        onValueChange = { spreadsheetIdInput = it },
                        label = { Text("ID Spreadsheet (Opsional jika buat baru)") },
                        modifier = Modifier.fillMaxWidth()
                    )

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            enabled = !busy && accessToken.isNotBlank(),
                            onClick = {
                                scope.launch {
                                    busy = true
                                    statusMsg = null
                                    try {
                                        val meta = GoogleSheetsClient.createAndSyncSpreadsheet(
                                            accessToken.trim(),
                                            config,
                                            activePeriod,
                                            rows,
                                            hostName
                                        )
                                        onUpdateSheetMeta(meta)
                                        spreadsheetIdInput = meta.spreadsheetId ?: ""
                                        statusMsg = "Berhasil membuat & sinkronisasi ke: ${meta.spreadsheetTitle}"
                                    } catch (e: Exception) {
                                        statusMsg = "Gagal: ${e.message}"
                                    } finally {
                                        busy = false
                                    }
                                }
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary),
                            modifier = Modifier.weight(1f)
                        ) { Text("Buat Sheets Baru", fontSize = 12.sp) }

                        OutlinedButton(
                            enabled = !busy && accessToken.isNotBlank() && spreadsheetIdInput.isNotBlank(),
                            onClick = {
                                scope.launch {
                                    busy = true
                                    statusMsg = null
                                    try {
                                        val tab = "Laporan ${activePeriod.bulanLabel}"
                                        GoogleSheetsClient.syncToExistingSpreadsheet(
                                            accessToken.trim(),
                                            spreadsheetIdInput.trim(),
                                            tab,
                                            config,
                                            activePeriod,
                                            rows,
                                            hostName
                                        )
                                        onUpdateSheetMeta(sheetMeta.copy(spreadsheetId = spreadsheetIdInput.trim(), sheetTabName = tab))
                                        statusMsg = "Berhasil sinkronisasi ke tab $tab"
                                    } catch (e: Exception) {
                                        statusMsg = "Gagal: ${e.message}"
                                    } finally {
                                        busy = false
                                    }
                                }
                            },
                            modifier = Modifier.weight(1f)
                        ) { Text("Sinkronkan", fontSize = 12.sp) }
                    }

                    if (!statusMsg.isNullOrBlank()) {
                        Text(statusMsg!!, fontSize = 12.sp, color = EmeraldPrimary)
                    }
                    if (!sheetMeta.spreadsheetUrl.isNullOrBlank()) {
                        Text("URL Spreadsheet: ${sheetMeta.spreadsheetUrl}", fontSize = 11.sp, color = SlateMuted)
                    }
                }
            }
        }
    }
}
