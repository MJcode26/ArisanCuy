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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kasarisan.app.data.ArisanConfig
import com.kasarisan.app.data.ArisanEngine
import com.kasarisan.app.data.ArisanPeriod
import com.kasarisan.app.data.ComputedLedgerRow
import com.kasarisan.app.data.InvitationLetterData
import com.kasarisan.app.data.Member
import com.kasarisan.app.data.MemberDebtBalance
import com.kasarisan.app.data.MulangNaroPairSummary
import com.kasarisan.app.data.PeriodSettlementSummary
import com.kasarisan.app.ui.theme.AmberText
import com.kasarisan.app.ui.theme.EmeraldDark
import com.kasarisan.app.ui.theme.EmeraldLightBg
import com.kasarisan.app.ui.theme.EmeraldPrimary
import com.kasarisan.app.ui.theme.SlateBorder
import com.kasarisan.app.ui.theme.SlateMuted
import com.kasarisan.app.ui.theme.SlateText
import com.kasarisan.app.util.ReportGenerator

@Composable
fun MatrixScreen(
    pairs: List<MulangNaroPairSummary>,
    balances: List<MemberDebtBalance>
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text("Saldo Hutang-Piutang (Mulang - Naro)", fontWeight = FontWeight.Bold, fontSize = 16.sp, color = SlateText)
        }

        items(balances, key = { it.member.id }) { b ->
            Card(
                colors = CardDefaults.cardColors(containerColor = Color.White),
                border = BorderStroke(1.dp, SlateBorder),
                shape = RoundedCornerShape(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(b.member.nama, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        Text(
                            text = if (b.alreadyHosted) "Tuan Rumah: ${b.hostedPeriodLabel}" else "Belum Tuan Rumah",
                            fontSize = 12.sp,
                            color = SlateMuted
                        )
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text("Piutang Naro: ${ArisanEngine.formatRupiah(b.totalPiutangNaro)}", fontSize = 11.sp, color = EmeraldPrimary, fontFamily = FontFamily.Monospace)
                        Text("Kewajiban Mulang: ${ArisanEngine.formatRupiah(b.totalHutangMulang)}", fontSize = 11.sp, color = AmberText, fontFamily = FontFamily.Monospace)
                    }
                }
            }
        }

        item {
            Text("Pasangan Kewajiban Mulang Aktif (${pairs.size})", fontWeight = FontWeight.Bold, fontSize = 15.sp, color = SlateText, modifier = Modifier.padding(top = 6.dp))
        }

        items(pairs) { p ->
            Card(
                colors = CardDefaults.cardColors(containerColor = Color.White),
                border = BorderStroke(1.dp, SlateBorder),
                shape = RoundedCornerShape(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("${p.debtorName} → ${p.creditorName}", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                        Text("Asal Naro: ${p.originPeriodLabel}", fontSize = 11.sp, color = SlateMuted)
                    }
                    Text(ArisanEngine.formatRupiah(p.amount), fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = AmberText)
                }
            }
        }
    }
}

@Composable
fun WhatsAppScreen(
    period: ArisanPeriod,
    rows: List<ComputedLedgerRow>,
    hostName: String,
    hostMember: Member?,
    config: ArisanConfig,
    settlement: PeriodSettlementSummary,
    onMarkWaSent: (String) -> Unit
) {
    val context = LocalContext.current
    val hostSummary = ArisanEngine.buildHostSettlementWhatsAppMessage(hostName, period, config, settlement)
    val broadcast = ArisanEngine.buildWhatsAppGroupBroadcast(rows, period, hostName, config)

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = EmeraldLightBg),
                border = BorderStroke(1.dp, EmeraldPrimary.copy(alpha = 0.3f)),
                shape = RoundedCornerShape(12.dp)
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Ringkasan Tuan Rumah ($hostName)", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = EmeraldDark)
                    Text(
                        "Dana Bersih: ${ArisanEngine.formatRupiah(settlement.danaBersihTuanRumahPaid)} (Bruto ${ArisanEngine.formatRupiah(settlement.totalSetoranBrutoPaid)} - Kas ${ArisanEngine.formatRupiah(settlement.kasTuanRumah)} - Admin ${ArisanEngine.formatRupiah(settlement.biayaAdminTuanRumah)})",
                        fontSize = 12.sp,
                        color = EmeraldDark
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { ReportGenerator.openWhatsAppChat(context, hostMember?.whatsapp ?: "", hostSummary) },
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary)
                        ) {
                            Icon(Icons.Default.Send, contentDescription = null)
                            Spacer(Modifier.width(4.dp))
                            Text("Kirim ke WA Tuan Rumah", fontSize = 12.sp)
                        }
                        OutlinedButton(onClick = { ReportGenerator.openWhatsAppChat(context, "", broadcast) }) {
                            Text("Broadcast Grup", fontSize = 12.sp)
                        }
                    }
                }
            }
        }

        item {
            Text("Antrean Pengingat Anggota Penyetor (${rows.size})", fontWeight = FontWeight.Bold, fontSize = 15.sp, color = SlateText)
        }

        items(rows, key = { it.member.id }) { row ->
            Card(
                colors = CardDefaults.cardColors(containerColor = Color.White),
                border = BorderStroke(1.dp, SlateBorder),
                shape = RoundedCornerShape(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(row.member.nama, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        Text(
                            "${ArisanEngine.formatRupiah(row.totalTagihan)} · ${if (row.paid) "Lunas" else "Menunggu Pembayaran"}",
                            fontSize = 12.sp,
                            color = if (row.paid) EmeraldPrimary else AmberText
                        )
                    }
                    Button(
                        onClick = {
                            val msg = ArisanEngine.buildWhatsAppMessage(row, period, hostName, config)
                            onMarkWaSent(row.member.id)
                            ReportGenerator.openWhatsAppChat(context, row.member.whatsapp, msg)
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary)
                    ) {
                        Icon(Icons.Default.Send, contentDescription = null)
                        Spacer(Modifier.width(4.dp))
                        Text("Kirim WA", fontSize = 12.sp)
                    }
                }
            }
        }
    }
}

@Composable
fun InvitationScreen(
    data: InvitationLetterData,
    activePeriod: ArisanPeriod,
    hostName: String,
    onChange: (InvitationLetterData) -> Unit
) {
    val context = LocalContext.current
    val previewBitmap = remember(data) { ReportGenerator.renderInvitationBitmap(data) }
    val nomorSurat = ArisanEngine.formatNomorSurat(data)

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
                            Text("Surat Undangan Resmi", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                            Text("Nomor: $nomorSurat", fontFamily = FontFamily.Monospace, fontSize = 12.sp, color = EmeraldPrimary)
                        }
                        OutlinedButton(onClick = {
                            val shortName = hostName.replace(Regex("^(Ibu|Bapak|Sdr\\.?|Sdri\\.?)\\s+", RegexOption.IGNORE_CASE), "").trim()
                            onChange(
                                data.copy(
                                    nomorUrut = data.nomorUrut + 1,
                                    kodeRomawi = ArisanEngine.toRomanNumeral(activePeriod.periodeKe),
                                    namaTuanRumah = hostName,
                                    tempat = "Rumah $hostName",
                                    acara = "Tarikan ke-${activePeriod.periodeKe} ($shortName)"
                                )
                            )
                        }) { Text("Nomor Berikutnya", fontSize = 11.sp) }
                    }

                    OutlinedTextField(value = data.namaTuanRumah, onValueChange = { onChange(data.copy(namaTuanRumah = it)) }, label = { Text("Nama Tuan Rumah") }, modifier = Modifier.fillMaxWidth())
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(value = data.hari, onValueChange = { onChange(data.copy(hari = it)) }, label = { Text("Hari") }, modifier = Modifier.weight(1f))
                        OutlinedTextField(value = data.tanggal, onValueChange = { onChange(data.copy(tanggal = it)) }, label = { Text("Tanggal") }, modifier = Modifier.weight(1.5f))
                    }
                    OutlinedTextField(value = data.pukul, onValueChange = { onChange(data.copy(pukul = it)) }, label = { Text("Pukul") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = data.tempat, onValueChange = { onChange(data.copy(tempat = it)) }, label = { Text("Tempat") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = data.acara, onValueChange = { onChange(data.copy(acara = it)) }, label = { Text("Acara") }, modifier = Modifier.fillMaxWidth())

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = {
                                val file = ReportGenerator.saveBitmapAsJpg(context, previewBitmap, "Undangan-${data.nomorUrut}.jpg")
                                ReportGenerator.shareFileToWhatsApp(context, file, "image/jpeg", "Undangan $nomorSurat")
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Default.Share, contentDescription = null)
                            Spacer(Modifier.width(4.dp))
                            Text("Kirim JPG ke WA", fontSize = 12.sp)
                        }
                        OutlinedButton(
                            onClick = {
                                val file = ReportGenerator.saveBitmapAsPdf(context, previewBitmap, "Undangan-${data.nomorUrut}.pdf", landscape = false)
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

        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = Color.White),
                border = BorderStroke(1.dp, SlateBorder),
                shape = RoundedCornerShape(12.dp)
            ) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Text("Pratinjau Surat Undangan", fontSize = 12.sp, color = SlateMuted)
                    Spacer(Modifier.height(8.dp))
                    HorizontalDivider(color = SlateBorder)
                    Image(
                        bitmap = previewBitmap.asImageBitmap(),
                        contentDescription = "Pratinjau Surat Undangan",
                        modifier = Modifier.fillMaxWidth().padding(top = 8.dp)
                    )
                }
            }
        }
    }
}
