/* ==========================================================
   Body Scent — script.js (ใช้ร่วมกันทุกหน้า)
   - product.html : โหลดสินค้า + กรองตาม mood
   - order.html   : เติมสินค้า/ราคาจาก URL + ส่งออเดอร์
   - admin.html   : แสดงออเดอร์จาก CSV
   ========================================================== */

const APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbwioCamkbnLCP0nb0RpSYah-Uur7GZaaBWHgjGlFX1g5j_HHHwt0XEnjGjMVESGxj_amw/exec";

const CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vRRyrkq0350_5fkqwTPI6fqacPhZOnmk03hJXqrQXXE26J-_6Ft-0PCyP-sd_LDKt7RZd8TyuGz97u6/pub?gid=0&single=true&output=csv";

const MOODS = [
  { key: "all", label: "ทั้งหมด" },
  { key: "fresh", label: "Fresh" },
  { key: "sweet", label: "Sweet" },
  { key: "confident", label: "Confident" },
  { key: "romance", label: "Romance" },
];

document.addEventListener("DOMContentLoaded", () => {
  if (document.getElementById("product-list")) initProductPage();
  if (document.getElementById("orderForm")) initOrderPage();
  if (document.querySelector("#ordersTable tbody")) initAdminPage();
});

/* ==========================================================
   1) หน้าสินค้า (product.html)
   ========================================================== */
let allProducts = [];

async function initProductPage() {
  const list = document.getElementById("product-list");

  try {
    const res = await fetch("products.json");
    if (!res.ok) throw new Error("HTTP " + res.status);
    allProducts = await res.json();
  } catch (error) {
    console.error(error);
    list.textContent = "ไม่สามารถโหลดรายการสินค้าได้ กรุณาลองใหม่อีกครั้ง";
    return;
  }

  // mood เริ่มต้นจาก ?mood=xxx (ถ้าไม่ถูกต้องให้แสดงทั้งหมด)
  const param = (new URLSearchParams(window.location.search).get("mood") || "")
    .toLowerCase();
  const initial = MOODS.some((m) => m.key === param) ? param : "all";

  renderFilterBar(initial);
  renderProducts(initial);
}

function renderFilterBar(activeKey) {
  const bar = document.getElementById("filter-bar");
  if (!bar) return;
  bar.innerHTML = "";

  MOODS.forEach((m) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = m.label;
    btn.dataset.mood = m.key;
    if (m.key === activeKey) btn.classList.add("is-active");

    btn.addEventListener("click", () => {
      bar.querySelectorAll("button").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      renderProducts(m.key);
    });

    bar.appendChild(btn);
  });
}

function renderProducts(moodKey) {
  const list = document.getElementById("product-list");
  list.innerHTML = "";

  const items =
    moodKey === "all" ? allProducts : allProducts.filter((p) => p.mood === moodKey);

  if (items.length === 0) {
    list.textContent = "ไม่พบสินค้าในหมวดนี้";
    return;
  }

  items.forEach((p) => list.appendChild(buildCard(p)));
}

function buildCard(p) {
  const card = document.createElement("article");
  card.className = "card mood-" + p.mood;

  // รูป
  const imgWrap = document.createElement("div");
  imgWrap.className = "card__image";
  const img = document.createElement("img");
  img.src = p.image;
  img.alt = p.name;
  img.loading = "lazy";
  // ถ้ารูปโหลดไม่ได้ ให้แสดงกรอบสีครีมพร้อมชื่อ mood แทน
  img.addEventListener("error", () => {
    imgWrap.classList.add("card__image--empty");
    imgWrap.textContent = p.mood;
  });
  imgWrap.appendChild(img);

  // เนื้อหา
  const body = document.createElement("div");
  body.className = "card__body";

  const moodLabel = document.createElement("span");
  moodLabel.className = "card__mood";
  const dot = document.createElement("span");
  dot.className = "mood-dot";
  moodLabel.appendChild(dot);
  moodLabel.appendChild(document.createTextNode(p.mood));

  const title = document.createElement("h3");
  title.className = "card__title";
  title.textContent = p.name;

  const meta = document.createElement("div");
  meta.className = "card__meta";

  const size = document.createElement("span");
  size.className = "card__size";
  size.textContent = p.size || (p.type === "rollon" ? "โรลออน" : "");

  const price = document.createElement("span");
  price.className = "price";
  price.textContent = Number(p.price).toLocaleString("th-TH");
  const unit = document.createElement("small");
  unit.textContent = "บาท";
  price.appendChild(unit);

  meta.appendChild(size);
  meta.appendChild(price);

  // ปุ่มสั่งซื้อ -> order.html?item=...&price=...
  const btn = document.createElement("a");
  btn.className = "btn btn--accent btn--block";
  btn.textContent = "สั่งซื้อ";
  btn.href =
    "order.html?item=" +
    encodeURIComponent(p.name) +
    "&price=" +
    encodeURIComponent(p.price);
  btn.style.marginTop = "var(--space-sm)";

  body.appendChild(moodLabel);
  body.appendChild(title);
  body.appendChild(meta);
  body.appendChild(btn);

  card.appendChild(imgWrap);
  card.appendChild(body);
  return card;
}

/* ==========================================================
   2) หน้าสั่งซื้อ (order.html)
   ========================================================== */
function initOrderPage() {
  const form = document.getElementById("orderForm");
  const params = new URLSearchParams(window.location.search);

  // เติมช่องสินค้า (#items) และราคา (#total) อัตโนมัติ
  const itemsInput = document.getElementById("items");
  const totalInput = document.getElementById("total");
  const item = params.get("item");
  const price = params.get("price");

  if (item !== null && itemsInput) itemsInput.value = item;
  if (price !== null && totalInput) totalInput.value = price;

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const payload = {
      customerName: document.getElementById("customerName").value.trim(),
      contact: document.getElementById("contact").value.trim(),
      items: document.getElementById("items").value.trim(),
      total: document.getElementById("total").value.trim(),
      note: document.getElementById("note").value.trim(),
    };

    const submitBtn = form.querySelector('[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    fetch(APPS_SCRIPT_URL, {
      method: "POST",
      body: JSON.stringify(payload)
    })
    .then(() => { window.location.href = 'thankyou.html'; })
    .catch(error => {
      console.error(error);
      alert('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง');
      if (submitBtn) submitBtn.disabled = false;
    });
  });
}

/* ==========================================================
   3) หน้าแอดมิน (admin.html)
   ========================================================== */

// parse CSV เอง: รองรับ "..." , "" (quote ซ้อน) และขึ้นบรรทัดใหม่ในเซลล์
function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // ตัด BOM

  for (let i = 0; i < text.length; i++) {
    const c = text[i];

    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }

  // แถวสุดท้ายที่ไม่มี newline ปิดท้าย
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // ตัดแถวว่าง
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

async function initAdminPage() {
  const tbody = document.querySelector("#ordersTable tbody");
  const colCount = 6;

  const showMessage = (msg) => {
    tbody.innerHTML = "";
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = colCount;
    td.textContent = msg;
    td.style.textAlign = "center";
    tr.appendChild(td);
    tbody.appendChild(tr);
  };

  showMessage("กำลังโหลดข้อมูล...");

  let rows;
  try {
    const res = await fetch(CSV_URL);
    if (!res.ok) throw new Error("HTTP " + res.status);
    rows = parseCSV(await res.text());
  } catch (error) {
    console.error(error);
    showMessage("ไม่สามารถโหลดข้อมูลออเดอร์ได้");
    return;
  }

  // แถวแรกคือหัวคอลัมน์ -> ตัดออก, แล้วกลับลำดับให้รายการล่าสุดขึ้นก่อน
  const data = rows.slice(1).reverse();

  if (data.length === 0) {
    showMessage("ยังไม่มีออเดอร์");
    return;
  }

  tbody.innerHTML = "";
  data.forEach((r) => {
    const tr = document.createElement("tr");
    // คอลัมน์: วันเวลา, ชื่อลูกค้า, เบอร์โทร/Line, รายการสินค้า, จำนวนเงินรวม, หมายเหตุ
    for (let i = 0; i < colCount; i++) {
      const td = document.createElement("td");
      td.textContent = r[i] !== undefined ? r[i] : ""; // textContent กัน XSS จากข้อมูลลูกค้า
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  });
}
