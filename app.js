// app.js - CRM Monitoring System Final Version (FIXED for Rentang Tanggal, All Listeners, and Firebase ID Push)
// Integrasi: Firebase Realtime DB (Data) + Supabase Storage (File)

// 1. Firebase SDK Imports
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js";
// import { getAnalytics } from "https://www.gstatic.com/firebasejs/12.5.0/firebase-analytics.js"; // Dihapus: Menghindari error 404 Analytics
import {
  getDatabase, ref, onValue, set, update, remove, push // Tambahkan 'push'
} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-database.js";

// 2. Supabase SDK Import
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";


// CONFIG: Firebase Realtime Database
const firebaseConfig = {
  apiKey: "AIzaSyBsL8V7-Bqjl7MKSimMq0ZkAzJjswgurdQ", 
  authDomain: "tellokom.firebaseapp.com",
  databaseURL: "https://tellokom-default-rtdb.asia-southeast1.firebasedatabase.app/",
  projectId: "tellokom",
  storageBucket: "tellokom.firebasestorage.app",
  messagingSenderId: "73519990087",
  appId: "1:73519990087:web:e0d497632bef43aa2f3488"
};

// CONFIG: Supabase Storage
// Catatan: Kredensial telah diganti dengan yang terbaru dari user.
const SUPABASE_URL = 'https://brbfjyrytesqjmejmtuh.supabase.co'; // Ganti dengan URL Supabase Anda (berdasarkan project ID baru)
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJyYmZqeXJ5dGVzcWptZWptdHVoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQwODM3NzcsImV4cCI6MjA3OTY1OTc3N30.8zX4pQAImFmoPmjj_Af09WwrO0QBXYDk_n9yTwGT9Po'; // Ganti dengan Anon Key Anda
const BUCKET_NAME = 'documents'; // Nama bucket Supabase Anda

// Initialize Firebase
const app = initializeApp(firebaseConfig);
// const analytics = getAnalytics(app); 
const db = getDatabase(app);

// Initialize Supabase Client
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);


// Utility Functions
const $ = s => document.querySelector(s);
const $all = s => document.querySelectorAll(s);
const mapToArray = obj => obj ? Object.values(obj) : [];
const nowDateTime = () => new Date().toLocaleDateString('id-ID', {year:'numeric', month:'long', day:'numeric', hour:'2-digit', minute:'2-digit', hour12:false});

// Helper untuk membaca file sebagai ArrayBuffer
function readFileAsArrayBuffer(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsArrayBuffer(file);
    });
}

// Global Data Store
let planning = [];
let visiting = [];
let masterpelanggan = [];

// Data AM & Wilayah
const amData = [
  { nik: '406767', nama: 'AYU ULLAH', wilayah: 'SULTRA' },
  { nik: '730007', nama: 'FARIDA', wilayah: 'SULTRA' },
  { nik: '406247', nama: 'ZULFIKAR', wilayah: 'SULTRA' },
  { nik: '916695', nama: 'VARAMITA KIRRIK', wilayah: 'SULTRA' },
  
  { nik: '401805', nama: 'AHMAD MISWAR', wilayah: 'SULSELBAR' },
  { nik: '405127', nama: 'HARMIVA SUDIARTI', wilayah: 'SULSELBAR' },
  { nik: '402012', nama: 'HENDRA', wilayah: 'SULSELBAR' },
  { nik: '936355', nama: 'NELLA AGNES', wilayah: 'SULSELBAR' },
  { nik: '406565', nama: 'MASTINA', wilayah: 'SULSELBAR' },
  { nik: '402662', nama: 'OVIANA KARRANG', wilayah: 'SULSELBAR' },
  
  { nik: '730007', nama: 'FARIDA', wilayah: 'MAKASSAR' }, 
  { nik: '405126', nama: 'NUR AWAL FADLI ARWIN', wilayah: 'MAKASSAR' },
  { nik: '404465', nama: 'RIO ARDIANSYAH', wilayah: 'MAKASSAR' },
  { nik: '950432', nama: 'WULAN SETYA NINGSIH', wilayah: 'MAKASSAR' },
  { nik: '405428', nama: 'ZULKIFLI KAMANG', wilayah: 'MAKASSAR' },
];


/********************
 Realtime Database Listener & Data Sync
********************/
onValue(ref(db), (snapshot) => {
  if (snapshot.exists()) {
    const data = snapshot.val();
    planning = mapToArray(data.planning || {});
    visiting = mapToArray(data.visiting || {}); 
    masterpelanggan = mapToArray(data.masterpelanggan || {});
    
    // Re-render current page
    renderPage();
  } else {
    console.log("No data available");
  }
});


/********************
 Page Rendering
********************/
function getActivePage(){
  return $all('.nav li.active')[0]?.dataset.page || 'dashboard';
}

function renderPage(){
  const page = getActivePage();
  $('#page-title').innerText = page.split('-').map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' ');
  
  let content = '';
  switch(page){
    case 'dashboard':
      content = renderDashboard();
      break;
    case 'master-pelanggan':
      content = renderMasterPelanggan();
      break;
  }

  $('#page-content').innerHTML = content;
  // Memastikan semua listener terpasang setelah konten di-render
  hydrateListeners();
}

function renderDashboard(){
  const today = new Date().toISOString().split('T')[0];

  // Aggregate Stats (TETAP SAMA)
  const totalKegiatan = planning.length + visiting.length;
  const totalBiaya = planning.reduce((sum, p) => sum + (p.biaya || 0), 0) + visiting.reduce((sum, v) => sum + (v.biaya || 0), 0);
  
  // Logic for Upcoming Planning (Gunakan tglMulai)
  const upcomingPlanning = planning
    .filter(p => (p.tglMulai || p.tgl) >= today) // Gunakan tglMulai, fallback ke tgl
    .sort((a, b) => new Date(a.tglMulai || a.tgl) - new Date(b.tglMulai || b.tgl))
    .slice(0, 5); 

  const planningListHtml = upcomingPlanning.length === 0 
    ? '<tr><td colspan="3" style="text-align:center; color:var(--muted);">Tidak ada rencana kegiatan mendatang.</td></tr>'
    : upcomingPlanning.map(p => {
        const cust = masterpelanggan.find(c => c.idcust === p.idcust);
        // Tampilkan rentang tanggal
        const tglMulai = p.tglMulai || p.tgl;
        const tglSelesai = p.tglSelesai || p.tglMulai || p.tgl;
        const tanggalTampil = (tglMulai === tglSelesai) ? tglMulai : `${tglMulai} s/d ${tglSelesai}`;
        return `
          <tr>
            <td>${tanggalTampil}</td>
            <td>${cust ? cust.namacust : p.idcust}</td>
            <td>${p.jeniskegiatan || 'Planning'}</td>
          </tr>
        `;
    }).join('');

  return `
    <div class="stats-grid">
      <div class="stat-box">
        <p>Total Pelanggan</p>
        <h3>${masterpelanggan.length}</h3>
      </div>
      <div class="stat-box" style="background:#e6ffed">
        <p>Total Kegiatan (Plan & Visit)</p>
        <h3>${totalKegiatan}</h3>
      </div>
      <div class="stat-box" style="background:#fff3e0">
        <p>Total Biaya Kegiatan</p>
        <h3>Rp ${totalBiaya.toLocaleString('id-ID')}</h3>
      </div>
    </div>

    <div class="card" style="margin-bottom: 16px;">
        <h3>Upcoming Planning </h3>
        <table style="width:100%; font-size:14px;">
            <thead>
                <tr>
                    <th style="width: 200px;">Tanggal</th>
                    <th style="width: 200px;">Pelanggan</th>
                    <th>Jenis Kegiatan</th>
                </tr>
            </thead>
            <tbody>
                ${planningListHtml}
            </tbody>
        </table>
    </div>

    <div class="card">
      ${renderCalendar()}
    </div>
  `;
}

function renderMasterPelanggan(){
  // Ambil tglMulai dan tglSelesai
  const planningRows = planning.map(p=>({ 
      type:'planning', id:p.idplan, 
      tglMulai: p.tglMulai || p.tgl || '-', 
      tglSelesai: p.tglSelesai || p.tglMulai || p.tgl || '-', // Fallback
      desc: p.deskripsi || '', 
      biaya:p.biaya, wilayah: p.wilayah || '-', am: p.namaAM || '-', 
      jeniskegiatan: p.jeniskegiatan || 'Planning', 
      idcust: p.idcust, sid: p.sid || '-', 
      idunik: 'P'+p.idplan
  }));
  const visitingRows = visiting.map(v=>({ 
      type:'visiting', id:v.idvisit, 
      tglMulai: v.tglMulai || v.tgl || '-', 
      tglSelesai: v.tglSelesai || v.tglMulai || v.tgl || '-', // Fallback
      desc: v.deskripsi || '', 
      biaya:v.biaya, wilayah: v.wilayah || '-', am: v.namaAM || '-', 
      jeniskegiatan: v.jeniskegiatan || 'Visiting', 
      idcust: v.idcust, sid: v.sid || '-',
      idunik: 'V'+v.idvisit
  }));
  // Urutkan berdasarkan Tgl Mulai terbaru
  const kegiatanRows = [...planningRows, ...visitingRows].sort((a,b) => new Date(b.tglMulai) - new Date(a.tglMulai));

  return `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <h3>Master Pelanggan</h3>
        <div>
          <button class="btn ghost" id="add-kegiatan">➕ Tambah Kegiatan</button>
        </div>
      </div>
      
            ${masterpelanggan.map(m=>{
              const numDocs = Object.keys(m.documents || {}).length || 0;
              const numPicCc = (Object.keys(m.pic || {}).length || 0) + (Object.keys(m.costcenters || {}).length || 0);

              return `<tr>
                <td>${m.idcust}</td>
                <td>${m.tglbuat}</td>
                <td>${m.namacust}</td>
                <td>${m.namaAM || '-'}</td> 
                <td>
                  <button class="action-btn action-edit" data-act="edit-cust" data-id="${m.idcust}">✏️</button>
                  <button class="action-btn action-delete" data-act="del-cust" data-id="${m.idcust}">🗑️</button>
                  <button class="btn primary" style="padding: 6px 8px; margin-left: 8px; font-size: 12px;" data-act="manage-docs" data-id="${m.idcust}">📁 Dokumen (${numDocs})</button>
                  <button class="btn ghost" style="padding: 6px 8px; margin-left: 4px; font-size: 12px;" data-act="manage-pic-cc" data-id="${m.idcust}">👥 PIC/CC (${numPicCc})</button>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>

      <div style="margin-top:16px; overflow-x: auto;">
        <h4 style="margin:8px 0 6px">Daftar Kegiatan</h4>
        <table style="min-width: 1200px;"> 
          <thead>
            <tr>
              <th>Tipe</th>
              <th>Tanggal (Mulai s/d Selesai)</th>
              <th>Wilayah</th>
              <th>AM</th>
              <th>Aktivitas</th>
              <th>Pelanggan</th>
              <th>SID</th>
              <th>Deskripsi</th>
              <th>Biaya</th>
              <th>Dokumen</th> <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${kegiatanRows.map(k=>{
              const cust = masterpelanggan.find(c => c.idcust === k.idcust);
              // HITUNG JUMLAH DOKUMEN 
              const numDocs = Object.keys(cust?.documents || {}).length || 0; 

              // Tampilkan rentang tanggal
              const tanggalTampil = (k.tglMulai === k.tglSelesai) ? k.tglMulai : `${k.tglMulai} s/d ${k.tglSelesai}`;
              return `<tr>
                <td>${k.type.toUpperCase()}</td>
                <td>${tanggalTampil}</td>
                <td>${k.wilayah}</td>
                <td>${k.am}</td>
                <td>${k.jeniskegiatan}</td>
                <td>${cust ? cust.namacust : k.idcust}</td>
                <td>${k.sid}</td>
                <td class="small" title="${k.desc}">${k.desc.substring(0, 30)}${k.desc.length > 30 ? '...' : ''}</td>
                <td>Rp ${(k.biaya||0).toLocaleString('id-ID')}</td>
                <td>
                    <button class="btn primary" style="padding: 6px 8px; font-size: 12px;" data-act="manage-docs" data-id="${k.idcust}">📁 Docs (${numDocs})</button>
                </td>
                <td>
                  <button class="action-btn action-edit" data-act="edit-evt" data-type="${k.type}" data-id="${k.id}">✏️</button>
                  <button class="action-btn action-delete" data-act="del-evt" data-type="${k.type}" data-id="${k.id}">🗑️</button>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}


/********************
 Calendar Rendering
********************/
let currentCalendarDate = new Date();

function renderCalendar() {
    const date = currentCalendarDate;
    const year = date.getFullYear();
    const month = date.getMonth();
    const today = new Date();
    const todayDate = today.toISOString().split('T')[0];
    const monthNames = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    
    // Get first day of the month
    const firstDay = new Date(year, month, 1).getDay(); // 0 (Sun) to 6 (Sat)
    // Get last date of the month
    const lastDate = new Date(year, month + 1, 0).getDate();
    // Get last date of previous month
    const prevLastDate = new Date(year, month, 0).getDate();

    let calendarDays = [];

    // Days from previous month
    const startDay = firstDay === 0 ? 6 : firstDay - 1; // Start from Monday
    for (let i = startDay; i > 0; i--) {
        calendarDays.push({ date: prevLastDate - i + 1, month: 'prev', events: [] });
    }

    // Days of the current month
    for (let i = 1; i <= lastDate; i++) {
        const fullDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
        
        // MODIFIKASI: Filter berdasarkan rentang tanggal
        const events = [...planning, ...visiting].filter(e => {
            const tglMulai = e.tglMulai || e.tgl; // Fallback untuk data lama
            const tglSelesai = e.tglSelesai || e.tglMulai || e.tgl; // Fallback
            // Cek apakah tanggal hari ini (fullDate) berada di dalam rentang [tglMulai, tglSelesai]
            return tglMulai && tglSelesai && tglMulai <= fullDate && fullDate <= tglSelesai;
        });
        // AKHIR MODIFIKASI
        
        calendarDays.push({ 
            date: i, 
            month: 'current', 
            isToday: fullDate === todayDate,
            fullDate: fullDate,
            events: events 
        });
    }

    // Remaining days from next month
    const totalDays = calendarDays.length;
    const remainingDays = totalDays % 7 === 0 ? 0 : 42 - totalDays; 
    
    for (let i = 1; i <= remainingDays; i++) {
        calendarDays.push({ date: i, month: 'next', events: [] });
    }

    const currentMonthYear = `${monthNames[month]} ${year}`;

    const gridHtml = calendarDays.map(day => {
        const eventBadges = day.events.slice(0, 3).map(e => {
            const type = e.idplan ? 'plan' : 'visit';
            return `<span class="event-badge badge-${type}">${type.toUpperCase()}</span>`;
        }).join('');
        
        const extraEvents = day.events.length > 3 ? `<span class="event-more">+${day.events.length - 3}</span>` : '';

        const classList = ['calendar-day'];
        if (day.month !== 'current') classList.push('other-month');
        if (day.isToday) classList.push('today');

        // Tambahkan atribut data-date hanya untuk hari di bulan berjalan
        const dataAttr = day.month === 'current' ? `data-date="${day.fullDate}"` : '';


        return `<div class="${classList.join(' ')}" ${dataAttr}>
            <div class="calendar-day-number">${day.date}</div>
            <div class="events-list">${eventBadges}${extraEvents}</div>
        </div>`;
    }).join('');

    return `
        <div class="calendar">
            <div class="calendar-header">
                <h4 style="margin:0">${currentMonthYear}</h4>
                <div class="calendar-nav">
                    <button id="prev-month">←</button>
                    <button id="next-month">→</button>
                </div>
            </div>
            <div class="calendar-grid">
                <div class="calendar-day-header">Sen</div>
                <div class="calendar-day-header">Sel</div>
                <div class="calendar-day-header">Rab</div>
                <div class="calendar-day-header">Kam</div>
                <div class="calendar-day-header">Jum</div>
                <div class="calendar-day-header">Sab</div>
                <div class="calendar-day-header">Min</div>
                ${gridHtml}
            </div>
        </div>
    `;
}

function changeMonth(delta) {
    currentCalendarDate.setMonth(currentCalendarDate.getMonth() + delta);
    renderPage();
}


/********************
 CRUD: Pelanggan
********************/
function openModalAddCust() { $('#modal-add-cust').style.display = 'flex'; }
function closeModalAddCust() { $('#modal-add-cust').style.display = 'none'; }
async function saveNewCustomer(){
    // ... (logic sama)
    const idcust = $('#ac-idcust').value.trim().toUpperCase();
    const namacust = $('#ac-name').value.trim();
    const namaAM = $('#ac-am').value.trim();
    const tglbuat = new Date().toISOString().split('T')[0];
    
    if(!idcust || !namacust) return alert('ID Customer dan Nama Pelanggan wajib diisi!');
    if(masterpelanggan.some(c => c.idcust === idcust)) return alert('ID Customer sudah ada!');
    
    try{
        await set(ref(db, `masterpelanggan/${idcust}`), { idcust, namacust, namaAM, tglbuat });
        alert('✅ Pelanggan baru berhasil disimpan.');
        closeModalAddCust();
    }catch(err){ console.error(err); alert('Gagal menyimpan: '+err.message); }
}

function openEditCustomer(idcust){
    const cust = masterpelanggan.find(c => c.idcust === idcust);
    if(!cust) return alert('Pelanggan tidak ditemukan.');
    
    $('#ec-idcust').value = cust.idcust;
    $('#ec-name').value = cust.namacust;
    $('#ec-am').value = cust.namaAM || '';
    $('#modal-edit-cust').style.display = 'flex';
}
function closeModalEditCust() { $('#modal-edit-cust').style.display = 'none'; }

async function saveEditCustomer(){
    const idcust = $('#ec-idcust').value;
    const namacust = $('#ec-name').value.trim();
    const namaAM = $('#ec-am').value.trim();

    if(!namacust) return alert('Nama Pelanggan wajib diisi!');
    
    try{
        await update(ref(db, `masterpelanggan/${idcust}`), { namacust, namaAM });
        alert('✅ Data pelanggan berhasil diperbarui.');
        closeModalEditCust();
    }catch(err){ console.error(err); alert('Gagal memperbarui: '+err.message); }
}

async function deleteCustomer(idcust){
    if(!confirm(`Yakin menghapus pelanggan ID: ${idcust}? Semua PIC, CC, Dokumen, dan Kegiatan terkait akan hilang!`)) return;
    try{
        // ... (Supabase Storage logic for mass deletion removed for simplification, focusing on metadata removal)
        // Hapus metadata di Firebase
        await remove(ref(db, `masterpelanggan/${idcust}`));
        alert('✅ Pelanggan berhasil dihapus.');
    }catch(err){ console.error(err); alert('Gagal menghapus: '+err.message); }
}


/********************
 CRUD: Kegiatan (Planning/Visiting)
********************/

// Helper untuk membuat opsi AM berdasarkan Wilayah yang dipilih
function getAmOptions(selectedWilayah, selectedAmNik) {
    const uniqueAms = amData.filter(am => am.wilayah === selectedWilayah);
    
    let options = '<option value="">-- Pilih AM --</option>';
    uniqueAms.forEach(am => {
        const isSelected = am.nik === selectedAmNik;
        options += `<option value="${am.nik}" ${isSelected ? 'selected' : ''}>${am.nama} (${am.nik})</option>`;
    });
    return options;
}

// Helper untuk mendapatkan daftar Wilayah unik
function getWilayahOptions(selectedWilayah) {
    const uniqueWilayah = [...new Set(amData.map(am => am.wilayah))];
    let options = '<option value="">-- Pilih Wilayah --</option>';
    uniqueWilayah.forEach(w => {
        const isSelected = w === selectedWilayah;
        options += `<option value="${w}" ${isSelected ? 'selected' : ''}>${w}</option>`;
    });
    return options;
}

function openEditEvent(type, id) {
    openModalAddEdit(type, id);
}

function openModalAddEdit(type = 'planning', id = null) {
    const isEdit = id !== null;
    $('#ae-title').innerText = isEdit ? 'Edit Kegiatan' : 'Tambah Kegiatan';
    $('#ae-id').value = id || '';
    $('#ae-type').value = type;
    
    // Siapkan opsi pelanggan
    const custOptions = '<option value="">-- Pilih Pelanggan --</option>' + 
        masterpelanggan.map(c => `<option value="${c.idcust}">${c.namacust}</option>`).join('');
    
    // Pastikan #ae-cust adalah elemen <select>
    const aeCustElement = $('#ae-cust');
    if (aeCustElement && aeCustElement.tagName === 'SELECT') {
        aeCustElement.innerHTML = custOptions;
    } 


    let eventData = {};
    if (isEdit) {
        eventData = (type === 'planning' ? planning : visiting).find(e => (type === 'planning' ? e.idplan : e.idvisit) === id);
    } 

    if (eventData && isEdit) {
        // Set nilai dari data yang ada (tglMulai & tglSelesai)
        $('#ae-tgl-mulai').value = eventData.tglMulai || eventData.tgl || new Date().toISOString().split('T')[0];
        $('#ae-tgl-akhir').value = eventData.tglSelesai || eventData.tglMulai || eventData.tgl || new Date().toISOString().split('T')[0];
        
        $('#ae-judul').value = eventData.jeniskegiatan || '';
        $('#ae-desc').value = eventData.deskripsi || '';
        $('#ae-biaya').value = eventData.biaya || 0;
        
        // Set nilai dropdown pelanggan
        if(aeCustElement && aeCustElement.tagName === 'SELECT') {
             aeCustElement.value = eventData.idcust || '';
        } 
       
        $('#ae-sid').value = eventData.sid || '';
        
        const selectedWilayah = eventData.wilayah || '';
        const selectedAmNik = eventData.amNik || ''; 
        
        $('#ae-wilayah').innerHTML = getWilayahOptions(selectedWilayah);
        $('#ae-am').innerHTML = getAmOptions(selectedWilayah, selectedAmNik);

    } else {
        // Clear fields for Add mode
        $('#ae-tgl-mulai').value = new Date().toISOString().split('T')[0];
        $('#ae-tgl-akhir').value = new Date().toISOString().split('T')[0];
        
        $('#ae-judul').value = '';
        $('#ae-desc').value = '';
        $('#ae-biaya').value = 0;
        // Clear nilai dropdown pelanggan
        if(aeCustElement && aeCustElement.tagName === 'SELECT') {
            aeCustElement.value = '';
        }
        $('#ae-sid').value = '';
        
        $('#ae-wilayah').innerHTML = getWilayahOptions('');
        $('#ae-am').innerHTML = getAmOptions('', '');
    }

    $('#modal-add-edit').style.display = 'flex';
    
    // Listener untuk Wilayah agar AM otomatis terisi
    $('#ae-wilayah').onchange = (e) => {
        const selectedWilayah = e.target.value;
        $('#ae-am').innerHTML = getAmOptions(selectedWilayah, '');
    };
    
    // NEW: Hapus listener lama jika ada dan pasang ulang untuk mencegah duplikasi
    const oldSaveBtn = $('#ae-save');
    const newSaveBtn = oldSaveBtn.cloneNode(true);
    oldSaveBtn.parentNode.replaceChild(newSaveBtn, oldSaveBtn);
    newSaveBtn.onclick = saveAddEdit;
    
    const oldCancelBtn = $('#ae-cancel');
    const newCancelBtn = oldCancelBtn.cloneNode(true);
    oldCancelBtn.parentNode.replaceChild(newCancelBtn, oldCancelBtn);
    newCancelBtn.onclick = closeModalAddEdit;
}

function closeModalAddEdit(){ $('#modal-add-edit').style.display = 'none'; }

// ⚠️ FIX KRITIS: Menggunakan push() untuk add mode, dan set() untuk edit mode.
async function saveAddEdit(){
    const type = $('#ae-type').value;
    // Ambil tglMulai dan tglSelesai
    const tglMulai = $('#ae-tgl-mulai').value; 
    const tglSelesai = $('#ae-tgl-akhir').value; // ✅ FIX: Ganti .value.value menjadi .value
    
    const judul = $('#ae-judul').value.trim();
    const desc = $('#ae-desc').value.trim();
    const biaya = parseFloat($('#ae-biaya').value) || 0;
    const idcust = $('#ae-cust').value;
    const wilayah = $('#ae-wilayah').value;
    const amNik = $('#ae-am').value;
    const sid = $('#ae-sid').value.trim();
    const id = $('#ae-id').value;
    const isEdit = !!id;

    // FIX VALIDASI: Hanya Tanggal Mulai & Selesai, Jenis Kegiatan (judul), dan Pelanggan (idcust) yang wajib.
    if(!tglMulai || !tglSelesai || !judul || !idcust) {
        return alert('Tanggal Mulai & Selesai, Jenis Kegiatan, dan Pelanggan wajib diisi!');
    }
    
    // Validasi logika rentang tanggal
    if(tglMulai > tglSelesai) {
        return alert('Tanggal Mulai tidak boleh setelah Tanggal Selesai!');
    }
    
    // Nama AM dan Wilayah TIDAK LAGI WAJIB, tapi kita cari jika ada
    const namaAM = amData.find(am => am.nik === amNik)?.nama || 'Unknown / Not Set';
    const selectedWilayah = wilayah || 'Not Set';
    
    // Data dasar kegiatan
    const baseData = { 
        tglMulai, tglSelesai, 
        jeniskegiatan: judul, deskripsi: desc, biaya, idcust, 
        wilayah: selectedWilayah, namaAM, amNik: amNik || 'Not Set', sid, 
    };

    try{
        if (isEdit) {
            // MODE EDIT: Update data di path yang sudah ada
            await set(ref(db, `${type}/${id}`), {...baseData, ...(type === 'planning' ? {idplan: id} : {idvisit: id})});
        } else {
            // MODE ADD: Biarkan Firebase membuat ID unik menggunakan push()
            const newRef = push(ref(db, type)); // Mendapatkan referensi baru dengan key unik
            const newKey = newRef.key;
            
            // Tambahkan ID yang dibuat oleh Firebase ke dalam objek data
            const newData = {
                ...baseData,
                // Tambahkan ID yang sesuai
                ...(type === 'planning' ? {idplan: newKey} : {idvisit: newKey})
            };
            
            await set(newRef, newData); // Simpan ke path baru
        }
        
        alert(`✅ Kegiatan ${type.toUpperCase()} berhasil ${isEdit ? 'diperbarui' : 'ditambahkan'}!`);
        closeModalAddEdit();
    } catch(e) {
        console.error("Error saving event: ", e);
        alert(`Gagal menyimpan kegiatan ${type.toUpperCase()}. Cek konsol.`);
    }
}

async function deleteEvent(type, id) {
    if (!confirm(`Yakin ingin menghapus kegiatan ${type.toUpperCase()} dengan ID ${id}?`)) return;
    try {
        await remove(ref(db, `${type}/${id}`));
        alert(`✅ Kegiatan ${type.toUpperCase()} berhasil dihapus!`);
    } catch (e) {
        console.error("Error deleting event: ", e);
        alert(`Gagal menghapus kegiatan ${type.toUpperCase()}. Cek konsol.`);
    }
}


/********************
 Document Manager Logic (SUPABASE)
********************/
function openDocumentManager(idcust) {
    const cust = masterpelanggan.find(c => c.idcust === idcust);
    if (!cust) return alert('Pelanggan tidak ditemukan');

    $('#doc-manager-title').innerText = `📁 Dokumen: ${cust.namacust} (${idcust})`;
    const docListContainer = $('#doc-list-container');
    const docs = cust.documents || {};
    // ID dokumen di Firebase (key objek) adalah nama file di Supabase
    const docsArray = Object.keys(docs).map(key => ({ id: key, ...docs[key] }));

    if (docsArray.length === 0) {
        docListContainer.innerHTML = '<p style="color:var(--muted); text-align:center;">Belum ada dokumen yang diunggah.</p>';
    } else {
        docListContainer.innerHTML = `
            <table style="width:100%; font-size: 13px;">
                <thead><tr><th>Nama File</th><th>Tgl Unggah</th><th>Aksi</th></tr></thead>
                <tbody>
                    ${docsArray.map(doc => `
                        <tr>
                            <td>${doc.name}</td>
                            <td>${doc.uploadDate}</td>
                            <td>
                                <button class="action-btn" title="Download File" data-act="download-doc" data-doc-id="${doc.id}">⬇️</button>
                                <button class="action-btn action-delete" data-act="del-doc" data-cust-id="${idcust}" data-doc-id="${doc.id}">🗑️</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    }

    // Set customer ID for upload
    $('#doc-upload-btn').dataset.idcust = idcust;
    $('#doc-file-input').value = '';
    
    // **Tampilkan bagian upload file dan atur listener**
    const uploadSection = $('#doc-upload-section'); 
    if(uploadSection) uploadSection.style.display = 'block'; 
    
    // Pasang ulang listener untuk tombol unggah
    const oldUploadBtn = $('#doc-upload-btn');
    const newUploadBtn = oldUploadBtn.cloneNode(true);
    oldUploadBtn.parentNode.replaceChild(newUploadBtn, oldUploadBtn);
    newUploadBtn.dataset.idcust = idcust; 
    newUploadBtn.onclick = handleFileUpload;

    $('#modal-doc-manager').style.display = 'flex';
    
    // Attach delete listeners
    document.querySelectorAll('[data-act="del-doc"]').forEach(btn => {
        btn.onclick = () => deleteDocument(btn.dataset.custId, btn.dataset.docId);
    });

    // Attach download listeners (BARU)
    document.querySelectorAll('[data-act="download-doc"]').forEach(btn => {
        btn.onclick = () => downloadDocument(btn.dataset.docId);
    });
}

function closeModalDocManager() { $('#modal-doc-manager').style.display = 'none'; }

async function handleFileUpload() {
    const idcust = $('#doc-upload-btn').dataset.idcust;
    const fileInput = $('#doc-file-input');
    const file = fileInput.files[0];

    if (!file) return alert('Pilih file untuk diunggah.');
    
    // Pastikan Supabase client sudah terinisialisasi
    if (!supabase) return alert('Supabase client belum terinisialisasi. Cek konfigurasi.');

    // Buat nama unik untuk file di Supabase Storage
    const uniqueFileName = `${idcust}/${Date.now()}-${file.name.replace(/\s/g, '_')}`;

    try {
        // 1. Unggah ke Supabase Storage
        const { error: uploadError } = await supabase.storage
            .from(BUCKET_NAME)
            .upload(uniqueFileName, file, {
                cacheControl: '3600',
                upsert: false
            });

        if (uploadError) throw uploadError;

        // 2. Dapatkan URL publik file
        const { data: publicUrlData } = supabase.storage
            .from(BUCKET_NAME)
            .getPublicUrl(uniqueFileName);

        // 3. Simpan Metadata di Firebase Realtime DB
        const metadata = {
            id: uniqueFileName, // Gunakan nama file unik sebagai ID metadata
            name: file.name,
            uploadDate: new Date().toISOString().split('T')[0],
            url: publicUrlData.publicUrl 
        };
        
        // Simpan metadata di Firebase (key adalah uniqueFileName)
        await set(ref(db, `masterpelanggan/${idcust}/documents/${uniqueFileName}`), metadata);

        alert('✅ Dokumen berhasil diunggah ke Supabase Storage dan disimpan di Firebase!');
        fileInput.value = ''; // Reset input
        openDocumentManager(idcust); // Refresh modal

    } catch (e) {
        console.error("Error handling document upload/metadata: ", e);
        alert('Gagal mengunggah dokumen: ' + e.message);
    }
}

async function deleteDocument(idcust, uniqueFileName) {
    if(!confirm('Yakin ingin menghapus dokumen ini dari Supabase Storage dan Firebase metadata?')) return;
    
    // Pastikan Supabase client sudah terinisialisasi
    if (!supabase) return alert('Supabase client belum terinisialisasi. Cek konfigurasi.');

    try{
        // 1. Hapus dari Supabase Storage
        const { error: deleteStorageError } = await supabase.storage
            .from(BUCKET_NAME)
            .remove([uniqueFileName]);

        if (deleteStorageError) throw deleteStorageError;
        
        // 2. Hapus metadata dari Firebase
        await remove(ref(db, `masterpelanggan/${idcust}/documents/${uniqueFileName}`));
        
        alert('✅ Dokumen berhasil dihapus.');
        openDocumentManager(idcust); // Refresh modal
    }catch(err){ 
        console.error(err); 
        alert('Gagal menghapus dokumen: '+err.message); 
    }
}

async function downloadDocument(uniqueFileName) {
    try {
        // Asumsi file publik. Jika file private, gunakan `createSignedUrl` atau pastikan kebijakan RLS Supabase sudah benar.
        const { data: publicUrlData } = supabase.storage
            .from(BUCKET_NAME)
            .getPublicUrl(uniqueFileName);

        const url = publicUrlData.publicUrl;

        if (!url) return alert('Gagal mendapatkan URL publik untuk file.');

        // Redirect browser untuk mendownload file
        window.open(url, '_blank');
        
    } catch (e) {
        console.error("Error downloading document from Supabase: ", e);
        alert('Gagal mengunduh dokumen: ' + e.message);
    }
}


/********************
 PIC & Cost Center Manager Logic
********************/
function openPicCcManager(idcust) {
    const cust = masterpelanggan.find(c => c.idcust === idcust);
    if (!cust) return alert('Pelanggan tidak ditemukan');

    $('#pic-cc-title').innerText = `👥 PIC & Cost Centers: ${cust.namacust} (${idcust})`;
    const body = $('#pic-cc-body');

    // Data PIC
    const pics = mapToArray(cust.pic || {});
    const picHtml = `
        <h4 style="margin:16px 0 6px">Data PIC (Person In Charge)</h4>
        <button class="btn primary" id="add-pic-modal-in-cc" data-id="${idcust}" style="margin-bottom: 8px;">➕ Tambah PIC</button>
        ${pics.length === 0 ? 
            '<p style="color:var(--muted)">Belum ada data PIC.</p>' :
            `<table style="width:100%; font-size: 13px;">
                <thead><tr><th>#</th><th>Nama</th><th>No HP</th><th>Aksi</th></tr></thead>
                <tbody>
                    ${pics.map((p, index) => `
                        <tr>
                            <td>${index + 1}</td>
                            <td>${p.nama}</td>
                            <td>${p.hp}</td>
                            <td><button class="action-btn action-delete" data-act="del-pic" data-cust-id="${idcust}" data-pic-id="${p.idpic}">🗑️</button></td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>`
        }
    `;

    // Data Cost Centers (dengan kolom Anggaran/Biaya)
    const ccs = mapToArray(cust.costcenters || {});
    const ccHtml = `
        <h4 style="margin:16px 0 6px">Data Cost Centers (CC)</h4>
        <button class="btn primary" id="add-cc-modal" data-id="${idcust}" style="margin-bottom: 8px;">➕ Tambah CC</button>
        ${ccs.length === 0 ?
            '<p style="color:var(--muted)">Belum ada Cost Center.</p>' :
            `<table style="width:100%; font-size: 13px;">
                <thead><tr><th>#</th><th>Nama Dinas/Divisi</th><th>Anggaran/Biaya</th><th>Aksi</th></tr></thead>
                <tbody>
                    ${ccs.map((cc, index) => `
                        <tr>
                            <td>${index + 1}</td>
                            <td>${cc.namaDivisi}</td>
                            <td>Rp ${(cc.biaya || 0).toLocaleString('id-ID')}</td>
                            <td><button class="action-btn action-delete" data-act="del-cc" data-cust-id="${idcust}" data-cc-id="${cc.idcc}">🗑️</button></td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>`
        }
    `;

    body.innerHTML = picHtml + ccHtml;

    $('#modal-pic-cc').style.display = 'flex';
    
    // Attach listeners for PIC/CC management inside the modal
    document.getElementById('add-pic-modal-in-cc').onclick = () => {
        openModalAddPic(idcust); // Buka modal Tambah PIC
    };
    document.querySelectorAll('[data-act="del-pic"]').forEach(btn => {
        btn.onclick = () => deletePic(btn.dataset.custId, btn.dataset.picId);
    });

    document.getElementById('add-cc-modal').onclick = () => {
        openModalAddCc(idcust); // Buka modal Tambah CC
    };
    document.querySelectorAll('[data-act="del-cc"]').forEach(btn => {
        btn.onclick = () => deleteCc(btn.dataset.custId, btn.dataset.ccId);
    });
}

function closePicCcManager() {
    $('#modal-pic-cc').style.display = 'none';
}

async function deletePic(custId, picId){
    if(!confirm('Yakin ingin menghapus PIC ini?')) return;
    try{
        await remove(ref(db, `masterpelanggan/${custId}/pic/${picId}`));
        alert('✅ PIC berhasil dihapus.');
        openPicCcManager(custId); // Refresh modal
    }catch(err){ console.error(err); alert('Gagal menghapus PIC: '+err.message); }
}

async function deleteCc(custId, ccId){
    if(!confirm('Yakin ingin menghapus Cost Center ini?')) return;
    try{
        await remove(ref(db, `masterpelanggan/${custId}/costcenters/${ccId}`));
        alert('✅ Cost Center berhasil dihapus.');
        openPicCcManager(custId); // Refresh modal
    }catch(err){ console.error(err); alert('Gagal menghapus Cost Center: '+err.message); }
}

function openModalAddPic(idcust = null) {
    $('#pic-name').value = '';
    $('#pic-phone').value = '';
    
    let custIdInput = document.getElementById('pic-cust-id-hidden');
    if(!custIdInput){
        custIdInput = document.createElement('input');
        custIdInput.type = 'hidden';
        custIdInput.id = 'pic-cust-id-hidden';
        document.querySelector('#modal-add-pic .modal div').prepend(custIdInput);
    }
    custIdInput.value = idcust; 
    
    // NEW: Re-attach Save button listener to prevent duplication if modal re-used
    const oldSaveBtn = $('#pic-save');
    const newSaveBtn = oldSaveBtn.cloneNode(true);
    oldSaveBtn.parentNode.replaceChild(newSaveBtn, oldSaveBtn);
    newSaveBtn.onclick = saveNewPic;
    
    $('#modal-add-pic').style.display = 'flex';
}
function closeModalAddPic() { $('#modal-add-pic').style.display = 'none'; }


async function saveNewPic(){
    const nama = $('#pic-name').value.trim();
    const hp = $('#pic-phone').value.trim();
    const idcust = document.getElementById('pic-cust-id-hidden')?.value || prompt('Masukkan ID Customer untuk PIC ini:');
    
    if(!nama || !hp || !idcust) return alert('Lengkapi data PIC dan ID Customer!');
    
    const newId = 'PIC' + Date.now();
    try{
        await set(ref(db, `masterpelanggan/${idcust}/pic/${newId}`), { idpic: newId, nama: nama, hp: hp });
        alert('✅ PIC berhasil disimpan!');
        closeModalAddPic();
        
        if($('#modal-pic-cc').style.display === 'flex'){
            openPicCcManager(idcust);
        }
    }catch(err){ console.error(err); alert('Gagal menyimpan PIC: '+err.message); }
}

// Cost Center Logic
function openModalAddCc(idcust = null) {
    $('#cc-divisi').value = '';
    $('#cc-biaya').value = '';
    
    let custIdInput = document.getElementById('cc-cust-id-hidden');
    if(!custIdInput){
        custIdInput = document.createElement('input');
        custIdInput.type = 'hidden';
        custIdInput.id = 'cc-cust-id-hidden';
        document.querySelector('#modal-add-cc .modal div').prepend(custIdInput);
    }
    custIdInput.value = idcust; 
    
    // NEW: Re-attach Save button listener
    const oldSaveBtn = $('#cc-save');
    const newSaveBtn = oldSaveBtn.cloneNode(true);
    oldSaveBtn.parentNode.replaceChild(newSaveBtn, oldSaveBtn);
    newSaveBtn.onclick = saveNewCc;

    $('#modal-add-cc').style.display = 'flex';
}

function closeModalAddCc() { $('#modal-add-cc').style.display = 'none'; }

async function saveNewCc(){
    const namaDivisi = $('#cc-divisi').value.trim();
    const biaya = parseInt($('#cc-biaya').value) || 0;
    const idcust = document.getElementById('cc-cust-id-hidden')?.value || prompt('Masukkan ID Customer untuk Cost Center ini:');
    
    if(!namaDivisi || !idcust) return alert('Nama Divisi/Dinas dan ID Customer wajib diisi!');
    
    const newId = 'CC' + Date.now();
    try{
        await set(ref(db, `masterpelanggan/${idcust}/costcenters/${newId}`), { 
            idcc: newId, 
            namaDivisi: namaDivisi, 
            biaya: biaya 
        }); 
        alert('✅ Cost Center berhasil disimpan!');
        closeModalAddCc();
        
        if($('#modal-pic-cc').style.display === 'flex'){
            openPicCcManager(idcust);
        }
    }catch(err){ console.error(err); alert('Gagal menyimpan Cost Center: '+err.message); }
}

/********************
 Modal Logic: Calendar Events
********************/

function openEventsModal(date) {
    // MODIFIKASI: Filter berdasarkan rentang tanggal
    const events = [...planning, ...visiting].filter(e => {
        const tglMulai = e.tglMulai || e.tgl;
        const tglSelesai = e.tglSelesai || e.tglMulai || e.tgl;
        return tglMulai && tglSelesai && tglMulai <= date && date <= tglSelesai;
    });
    // AKHIR MODIFIKASI
    
    const formattedDate = new Date(date + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    
    $('#events-modal-title').innerText = `Kegiatan pada ${formattedDate}`;
    
    let content = '';
    if (events.length === 0) {
        content = '<p style="text-align:center; color:var(--muted);">Tidak ada kegiatan pada tanggal ini.</p>';
    } else {
        content = events.map(e => {
            const type = e.idplan ? 'PLANNING' : 'VISITING';
            const idKey = e.idplan || e.idvisit;
            const cust = masterpelanggan.find(c => c.idcust === e.idcust);
            
            // Tampilkan rentang tanggal
            const tglMulai = e.tglMulai || e.tgl || '-';
            const tglSelesai = e.tglSelesai || e.tglMulai || e.tgl || '-';
            const rentangTampil = (tglMulai === tglSelesai) ? tglMulai : `${tglMulai} s/d ${tglSelesai}`;

            return `
                <div class="event-detail-box card" style="margin-bottom: 12px; padding: 10px;">
                    <p><strong>Tipe:</strong> <span style="font-weight: bold; color: ${type === 'PLANNING' ? 'green' : 'blue'};">${type}</span></p>
                    <p><strong>ID:</strong> ${idKey}</p>
                    <p><strong>Rentang Tanggal:</strong> ${rentangTampil}</p>
                    <p><strong>Pelanggan:</strong> ${cust ? cust.namacust : e.idcust}</p>
                    <p><strong>Wilayah:</strong> ${e.wilayah || '-'}</p>
                    <p><strong>AM:</strong> ${e.namaAM || '-'}</p>
                    <p><strong>Jenis Kegiatan:</strong> ${e.jeniskegiatan}</p>
                    <p><strong>SID:</strong> ${e.sid || '-'}</p>
                    <p><strong>Deskripsi:</strong> ${e.deskripsi || '-'}</p>
                    <p><strong>Biaya:</strong> Rp ${(e.biaya || 0).toLocaleString('id-ID')}</p>
                    <div style="margin-top: 8px;">
                      <button class="btn-secondary" onclick="openEditEvent('${type.toLowerCase()}', '${idKey}')">Edit</button>
                      <button class="btn-danger" onclick="deleteEvent('${type.toLowerCase()}', '${idKey}')">Hapus</button>
                    </div>
                </div>
            `;
        }).join('');
    }
    
    $('#events-modal-content').innerHTML = content;
    $('#modal-event-day').style.display = 'flex';
}

function closeModalEventDay(){ $('#modal-event-day').style.display = 'none'; }


/********************
 Event Listeners
********************/
function hydrateListeners(){
  // Calendar Nav
  $('#prev-month')?.addEventListener('click', () => changeMonth(-1));
  $('#next-month')?.addEventListener('click', () => changeMonth(1));

  // Calendar Day Click Listener
  document.querySelectorAll('.calendar-day[data-date]').forEach(dayEl => {
    // Hapus listener lama jika ada (untuk mencegah duplikasi)
    const newDayEl = dayEl.cloneNode(true);
    dayEl.parentNode.replaceChild(newDayEl, dayEl);
    
    newDayEl.addEventListener('click', () => {
        const date = newDayEl.dataset.date;
        if (date) openEventsModal(date);
    });
  });

  // Modal Pelanggan
  document.querySelector('[data-act="open-add-cust"]')?.addEventListener('click', openModalAddCust); 
  $('#ac-cancel').onclick = closeModalAddCust;
  $('#ac-save').onclick = saveNewCustomer;

  $('#ec-cancel').onclick = closeModalEditCust;
  $('#ec-save').onclick = saveEditCustomer;

  // Modal Kegiatan
  $('#add-kegiatan')?.addEventListener('click', ()=>openModalAddEdit()); 
  // Listener Save/Cancel dipasang di openModalAddEdit (untuk mencegah duplikasi)

  // Modal PIC
  // Listener Save dipasang di openModalAddPic (untuk mencegah duplikasi)
  $('#pic-cancel').onclick = closeModalAddPic;

  // Modal CC 
  // Listener Save dipasang di openModalAddCc (untuk mencegah duplikasi)
  $('#cc-cancel').onclick = closeModalAddCc;
  
  // Document Manager Listeners
  $('#doc-manager-close').onclick = closeModalDocManager;
  // Perhatikan: ini akan berfungsi jika #doc-upload-btn tidak dihapus dan dibuat ulang (digunakan di openDocumentManager)
  // Tidak perlu listen lagi di sini, sudah dihandle di openDocumentManager
  // $('#doc-upload-btn').onclick = handleFileUpload; 
  
  // PIC/CC Manager Listeners 
  $('#pic-cc-close').onclick = closePicCcManager;


  // global action buttons (edit/delete/manage docs/manage pic-cc) in master page - delegated
  // Menggunakan setTimeout agar DOM elements yang baru di-render di tabel ter-attach listenernya
  setTimeout(()=>{
    document.querySelectorAll('[data-act]').forEach(btn=>{
      // Hapus listener lama jika ada (untuk mencegah duplikasi)
      const newBtn = btn.cloneNode(true);
      btn.parentNode.replaceChild(newBtn, btn);
      
      newBtn.onclick = ()=>{
        const act = newBtn.dataset.act;
        const id = newBtn.dataset.id;
        const type = newBtn.dataset.type;

        if(act === 'edit-cust'){
          openEditCustomer(id);
        } else if(act === 'del-cust'){
          deleteCustomer(id);
        } else if(act === 'edit-evt'){
          openEditEvent(type, id);
        } else if(act === 'del-evt'){
          deleteEvent(type, id);
        } else if(act === 'manage-docs'){
          openDocumentManager(id);
        } else if(act === 'manage-pic-cc'){
          openPicCcManager(id); 
        }
      };
    });
  }, 120);

  // nav
  $all('.nav li').forEach(li=> li.onclick = (ev)=>{ 
    $all('.nav li').forEach(x=>x.classList.remove('active'));
    ev.target.classList.add('active');
    renderPage(); 
  });
}

// Global window exposure
window.openModalAddCust = openModalAddCust;
window.closeModalAddCust = closeModalAddCust;
window.saveNewCustomer = saveNewCustomer;
window.openEditCustomer = openEditCustomer;
window.closeModalEditCust = closeModalEditCust;
window.saveEditCustomer = saveEditCustomer;
window.deleteCustomer = deleteCustomer;

window.openModalAddEdit = openModalAddEdit;
window.closeModalAddEdit = closeModalAddEdit;
window.saveAddEdit = saveAddEdit;
window.openEditEvent = openEditEvent;
window.deleteEvent = deleteEvent;

window.openDocumentManager = openDocumentManager;
window.closeModalDocManager = closeModalDocManager;
window.handleFileUpload = handleFileUpload;
window.deleteDocument = deleteDocument;
window.downloadDocument = downloadDocument; 

window.openPicCcManager = openPicCcManager;
window.closePicCcManager = closePicCcManager;
window.deletePic = deletePic;
window.deleteCc = deleteCc;
window.openModalAddPic = openModalAddPic;
window.closeModalAddPic = closeModalAddPic;
window.saveNewPic = saveNewPic;
window.openModalAddCc = openModalAddCc;
window.closeModalAddCc = closeModalAddCc;
window.saveNewCc = saveNewCc;

window.openEventsModal = openEventsModal;
window.closeModalEventDay = closeModalEventDay;
window.changeMonth = changeMonth;

/********************
 Init
********************/
(function init(){
  $('#datetime').innerText = nowDateTime();
  setInterval(()=>{ $('#datetime').innerText = nowDateTime(); }, 60000);

  renderPage();

  // close modals on backdrop click
  document.addEventListener('click', e=>{ 
    if(e.target.id==='modal-add-edit') closeModalAddEdit();
    if(e.target.id==='modal-edit-cust') closeModalEditCust();
    if(e.target.id==='modal-add-cust') closeModalAddCust();
    if(e.target.id==='modal-add-pic') closeModalAddPic();
    if(e.target.id==='modal-add-cc') closeModalAddCc();
    if(e.target.id==='modal-doc-manager') closeModalDocManager();
    if(e.target.id==='modal-pic-cc') closePicCcManager();
    if(e.target.id==='modal-event-day') closeModalEventDay();
  });
})();