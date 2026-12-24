// NEXUS - Dữ liệu vật phẩm (cần câu, mồi câu) và cơ chế cửa hàng đổi hàng mỗi giờ.
// File này chỉ chứa dữ liệu và hàm thuần, không phụ thuộc vào Worker, để sau này cơ chế câu cá dùng lại.

// Icon tùy chỉnh chỉ hiện trong tin nhắn/embed trên Discord. Secret và Trash chưa có icon riêng nên dùng emoji thường.
export const RARITY = {
  common: { e: "<:common:1566144745128853624>", n: "Common" },
  uncommon: { e: "<:uncommon:1566145261687017543>", n: "Uncommon" },
  rare: { e: "<:rare:1566145420030378064>", n: "Rare" },
  epic: { e: "<:epic:1566145643154645013>", n: "Epic" },
  legendary: { e: "<:legendary:1566145716060164196>", n: "Legendary" },
  mythic: { e: "<:mythic:1566145790861123674>", n: "Mythic" },
  secret: { e: "❔", n: "Secret" },
  trash: { e: "🗑️", n: "Trash" },
};

export const ITEMS = [
  // ---------- Cần câu ----------
  {
    id: "rod_dry_branch", type: "rod", icon: "🎣", name: "Cần Cành Cây Khô", price: 30, durability: 5,
    desc: "Một cành cây nhặt vội ven đường buộc thêm sợi chỉ may. Chỉ câu được cá con và rác.",
    buff: "+15% cơ hội câu được rác",
  },
  {
    id: "rod_bamboo", type: "rod", icon: "🎣", name: "Cần Tre", price: 50, durability: 15,
    desc: "Dẻo dai và quen thuộc ở mọi ao làng. Đủ sức kéo vài con cá nhỏ.",
    buff: "Không có",
  },
  {
    id: "rod_fiberglass", type: "rod", icon: "🎣", name: "Cần Sợi Thủy Tinh", price: 100, durability: 20,
    desc: "Bước đầu làm quen với đồ chuyên dụng. Bền hơn tre nhưng vẫn dễ cong khi gặp cá lớn.",
    buff: "Giảm 10% tỉ lệ câu hụt",
  },
  {
    id: "rod_iron", type: "rod", icon: "🎣", name: "Cần Câu Sắt", price: 500, durability: 50,
    desc: "Cứng cáp, nhẹ tay và vung cần cực mạnh.",
    buff: "Tăng 10% trọng lượng (kg) của cá câu được",
  },
  {
    id: "rod_gold", type: "rod", icon: "🎣", name: "Cần Câu Vàng", price: 2000, durability: 15,
    desc: "Lấp lánh ánh hoàng kim.",
    buff: "Tăng 10% tỉ lệ câu được 2 con cùng lúc (double catch)",
  },
  {
    id: "rod_coral", type: "rod", icon: "🎣", name: "Cần Lõi San Hô", price: 5000, durability: 30,
    desc: "Chế tác từ san hô cổ đại dưới đáy biển, tự động thu hút các loài sinh vật quý hiếm.",
    buff: "Tăng 20% câu được cá Epic",
  },
  {
    id: "rod_crystal", type: "rod", icon: "🎣", name: "Cần Câu Pha Lê", price: 10000, durability: 60,
    desc: "Được gọt giũa từ khối pha lê vĩnh cửu ngàn năm. Thân cần trong suốt phát ra luồng ma lực thuần khiết, dẫn dụ những sinh vật huyền bí từ sâu thẳm đại dương.",
    buff: "Tăng 5% câu được cá Mythic",
    special: "Sử dụng Mồi Pha Lê giúp tăng 10% trọng lượng của cá câu được",
  },
  {
    id: "rod_magma", type: "rod", icon: "🎣", name: "Cần Tinh Thạch Mắc Ma", price: 25000, durability: 100,
    desc: "Rèn từ lõi núi lửa và chịu được sức kéo của thủy quái.",
    buff: "20% không mất độ bền khi câu cá",
  },

  // ---------- Mồi câu ----------
  {
    id: "bait_bread", type: "bait", icon: "🍞", name: "Vụn Bánh Mì", price: 2,
    desc: "Vài mẩu bánh mì khô vụn, món ăn chống đói cho lũ cá nhỏ ven bờ.",
    attracts: ["common"],
  },
  {
    id: "bait_worm", type: "bait", icon: "🪱", name: "Giun Đất", price: 5,
    desc: "Món mồi kinh điển đầy sức sống, loài cá nào nhìn thấy cũng muốn đớp.",
    attracts: ["common", "uncommon"],
  },
  {
    id: "bait_shrimp", type: "bait", icon: "🦐", name: "Mồi Tôm", price: 10,
    desc: "Tôm tươi búng tanh tách dưới nước, kích thích bản năng săn mồi của cá lớn.",
    attracts: ["uncommon"],
  },
  {
    id: "bait_glow", type: "bait", icon: "💡", name: "Mồi Phát Sáng", price: 30,
    desc: "Tỏa ánh sáng xanh huyền ảo xua tan bóng tối, dẫn dụ sinh vật ẩn nấp nơi vực sâu.",
    attracts: ["uncommon", "rare"],
  },
  {
    id: "bait_kraken", type: "bait", icon: "🦑", name: "Thịt Thủy Quái", price: 100,
    desc: "Miếng thịt đậm mùi tanh nồng từ quái vật biển, chỉ những loài săn mồi hung dữ mới dám tới gần.",
    attracts: ["rare", "epic"],
  },
  {
    id: "bait_crystal", type: "bait", icon: "💎", name: "Mồi Pha Lê", price: 300,
    desc: "Khối pha lê ma thuật khúc xạ ánh sáng dưới đáy nước, khiến lũ cá bị mê hoặc hoàn toàn.",
    attracts: ["rare", "epic"],
    special: "Sử dụng Cần Câu Pha Lê giúp tăng 10% trọng lượng của cá câu được",
  },
  {
    id: "bait_ice", type: "bait", icon: "🧊", name: "Mồi Tinh Thể Băng", price: 400,
    desc: "Lạnh buốt thấu xương, tỏa hàn khí làm tê liệt con mồi ngay khoảnh khắc vừa chạm vào.",
    attracts: ["epic"],
    special: "Đóng băng: giảm 20% câu hụt",
  },
  {
    id: "bait_stardust", type: "bait", icon: "🌟", name: "Mồi Bụi Sao", price: 800,
    desc: "Những hạt bụi lấp lánh rơi xuống từ ngân hà, mang theo nguồn năng lượng phép thuật cổ xưa.",
    attracts: ["epic", "legendary"],
    special: "Tăng 20% tỉ lệ câu được 2 con cùng lúc (double catch)",
  },
  {
    id: "bait_dragon", type: "bait", icon: "🐉", name: "Mồi Long Huyết", price: 2000,
    desc: "Kết tinh từ máu rồng cổ đại sôi sục, tỏa ra uy áp khiến mọi thủy thần và sinh vật thần thoại phải quy phục.",
    attracts: ["epic", "legendary", "mythic"],
    special: "Tăng x1,25 giá trị cá câu được, tăng 15% trọng lượng của cá câu được",
  },
];


// ---------- Rìu (chặt gỗ bằng /chop) ----------
const axe = (id, name, price, durability, buff, desc) => ({ id, type: "axe", icon: "🪓", name, price, durability, buff, desc });
const AXES = [
  axe("axe_stone", "Rìu Đá Thô", 50, 10, "Không có",
    "Một mảnh đá mài vội được buộc chặt vào cành cây khô bằng dây thừng. Nó khá nặng, dễ sứt mẻ và khiến tay bạn phồng rộp, nhưng là khởi đầu không thể thiếu cho mọi tiều phu mới vào nghề."),
  axe("axe_copper", "Rìu Đồng", 200, 50, "Cộng thêm 1 gỗ mỗi lần chặt",
    "Lưỡi rìu được đúc từ đồng nguyên chất, mang sắc cam ánh kim bắt mắt. Dù kim loại này hơi mềm, nó vẫn bén hơn đá gấp bội và giúp bạn tiết kiệm kha khá sức lực trong rừng sâu."),
  axe("axe_iron", "Rìu Sắt", 700, 75, "Cộng thêm 2 gỗ mỗi lần chặt",
    "Công cụ tiêu chuẩn của những người thợ rừng lành nghề. Lưỡi thép rèn nguội cứng cáp cho phép bạn dễ dàng đốn hạ những thân gỗ cổ thụ cứng đầu mà rìu thường phải bó tay."),
  axe("axe_steel", "Rìu Thép Tinh Luyện", 2000, 90, "Cộng thêm 3 gỗ mỗi lần chặt và 20% không mất độ bền khi chặt",
    "Được luyện qua hàng trăm lần gõ búa của các bậc thầy rèn đúc. Lưỡi rìu sắc lẹm đến mức có thể lóc sạch lớp vỏ cây chỉ với một đường vung nhẹ."),
  // Chưa có mô tả từ chủ bot nên mình viết tạm cùng giọng văn, bạn thay lại ở đây nếu muốn
  axe("axe_mithril", "Rìu Mithril", 5000, 110, "Cộng thêm 4 gỗ khi chặt và 15% cơ hội x2 số gỗ chặt được",
    "Lưỡi rìu được rèn từ thứ kim loại huyền thoại nhẹ như lông vũ mà cứng hơn thép. Ánh bạc xanh nhạt chạy dọc thân rìu, và mỗi nhát chém đều ngân lên như tiếng chuông trong rừng sâu."),
  axe("axe_dragon", "Rìu Rồng Lửa", 12000, 130, "Cộng thêm 5 gỗ khi chặt và 40% cơ hội số gỗ chặt được nung thành quặng than",
    "Lưỡi rìu mang hơi thở rực cháy của loài rồng cổ đại, luôn âm ỉ những tia lửa đỏ rực. Mỗi nhát chém không chỉ đốn ngã cây cối mà còn thiêu rụi chúng thành những khối than củi thượng hạng."),
  axe("axe_pangu", "Thần Phủ Bàn Cổ", 40000, 150, "Cộng thêm 6 gỗ mỗi khi chặt, 20% cơ hội hồi lại 2 độ bền, 5% x2 số gỗ chặt được và +4% tỉ lệ chặt được Ngọc Cổ Thụ",
    "Bảo vật thất truyền từ thuở khai thiên lập địa, mang sức mạnh xé toạc cả không gian. Tương truyền rằng chỉ cần một nhát vung của Thần Phủ cũng đủ làm rung chuyển cả khu rừng nguyên sinh và đánh thức những kho báu ngủ quên."),
];

// ---------- Cúp (đào quặng bằng /mine) ----------
const pick = (id, name, price, durability, buff, mines, desc) => ({ id, type: "pickaxe", icon: "⛏️", name, price, durability, buff, mines, desc });
const PICKAXES = [
  pick("pick_wood", "Cúp Gỗ", 70, 10, "Không có", ["common"],
    "Một chiếc cúp làm từ loại gỗ già đanh chắc nhất khu rừng. Mũi cúp cùn đi rất nhanh khi va chạm với đá cứng, nhưng nó vừa đủ sức giúp bạn gom góp những viên than đầu tiên."),
  pick("pick_stone", "Cúp Đá", 200, 30, "Không có", ["common", "uncommon"],
    "Phần đầu cúp được đẽo gọt tỉ mỉ từ khối đá hoa cương nguyên khối. Sức nặng của đá tạo ra lực đập mạnh mẽ, dễ dàng phá vỡ lớp vỏ bọc của các mỏ đồng và sắt dưới lòng đất."),
  pick("pick_iron", "Cúp Sắt", 1000, 50, "Cộng thêm 1 khoáng sản common bất kỳ mỗi lần đào", ["common", "uncommon", "rare"],
    "Công cụ tiêu chuẩn của các thợ mỏ chuyên nghiệp tại vương quốc. Mũi sắt nhọn hoắt giúp bạn tách rời những vỉa vàng lấp lánh và các tinh thể đá quý ẩn sâu trong vách núi."),
  pick("pick_diamond", "Cúp Kim Cương", 5000, 80, "Cộng thêm 1 khoáng sản uncommon bất kỳ mỗi lần đào, 10% không mất độ bền khi đào", ["common", "uncommon", "rare", "epic"],
    "Được khảm những mảnh kim cương tinh khiết nhất ở hai đầu mũi nhọn. Độ cứng tuyệt đối của nó có thể xuyên thủng mọi tầng địa chất, thường xuyên làm lộ ra những túi đá quý nguyên chất."),
  pick("pick_titan", "Cúp Titan", 15000, 120, "Cộng thêm 2 khoáng sản uncommon bất kỳ mỗi lần đào, 10% không mất độ bền khi đào", ["common", "uncommon", "rare", "epic", "legendary"],
    "Chế tác từ hợp kim siêu bền của thời đại mới, gần như không thể bị bẻ cong hay nứt vỡ. Mỗi cú bổ xuống đều tạo ra dư chấn mạnh mẽ, làm sập cả một mảng lớn quặng quý xung quanh."),
  pick("pick_magma", "Cúp Mắc Ma", 30000, 130, "Cộng thêm 1 khoáng sản rare và 2 khoáng sản uncommon bất kỳ mỗi lần đào, 20% không mất độ bền khi đào, +9,5% tỉ lệ cho Thạch Mắc Ma", ["common", "uncommon", "rare", "epic", "legendary", "mythic"],
    "Bên trong lõi cúp chứa đựng dòng dung nham sôi sục lấy từ tâm núi lửa. Nhiệt lượng khổng lồ tỏa ra từ mũi cúp sẽ nung chảy quặng thô thành những thỏi kim loại sáng bóng ngay khi bạn vừa đào lên."),
  pick("pick_god", "Thần Cúp Phá Thiên", 70000, 150, "Cộng thêm 2 khoáng sản rare và 2 khoáng sản uncommon bất kỳ mỗi lần đào, 25% không mất độ bền khi đào, +10% tỉ lệ cho nhóm epic, +5% tỉ lệ cho nhóm legendary", ["common", "uncommon", "rare", "epic", "legendary", "mythic"],
    "Tương truyền đây là bảo vật được các vị thần dùng để kiến tạo nên các dãy núi. Chỉ một cú vung nhẹ cũng đủ làm nứt toác lớp vỏ trái đất, phơi bày những mạch quặng tinh tú và kho báu bị chôn vùi hàng ngàn năm."),
];

// ---------- Nguyên liệu (không bán trong cửa hàng; chỉ một số món có /item view) ----------
// Icon tạm bằng emoji màu cho tới khi bạn có icon riêng: đổi ở cột icon là xong
const mat = (id, name, icon, rarity, extra = {}) => ({ id, type: "material", icon, name, rarity, viewable: false, ...extra });
const MATERIALS = [
  mat("mat_wood", "Gỗ", "🪵", "common"),
  mat("mat_ancient_gem", "Ngọc Cổ Thụ", "🟢", "mythic", {
    viewable: true,
    desc: "Kết tinh từ dòng nhựa sống hàng ngàn năm của những cây đại thụ linh thiêng nhất khu rừng. Bên trong viên ngọc màu xanh lục bảo sâu thẳm dường như có một đốm sáng đang nhịp nhàng đập như trái tim của mẹ thiên nhiên.",
  }),
  mat("mat_pebble", "Đá Cuội", "🪨", "common"),
  mat("mat_coal", "Quặng Than", "⚫", "common"),
  mat("mat_copper", "Quặng Đồng", "🟠", "uncommon"),
  mat("mat_iron_ore", "Quặng Sắt", "🟤", "uncommon"),
  mat("mat_silver", "Quặng Bạc", "🔘", "rare"),
  mat("mat_gold_ore", "Quặng Vàng", "🟡", "rare"),
  mat("mat_amethyst", "Thạch Anh Tím", "🟣", "epic"),
  mat("mat_titanium", "Quặng Titan", "🔵", "epic"),
  mat("mat_diamond", "Kim Cương", "💎", "legendary"),
  mat("mat_mithril", "Quặng Mithril", "🔷", "legendary"),
  mat("mat_magma", "Thạch Mắc Ma", "🌋", "mythic", {
    viewable: true,
    desc: "Một khối khoáng thạch đen sẫm với những đường nứt rực đỏ như mạch máu đang chảy. Sức nóng âm ỉ bên trong nó không bao giờ tắt, sẵn sàng thiêu rụi mọi tạp chất để luyện nên những bảo vật mang sức mạnh hủy diệt.",
  }),
];
ITEMS.push(...AXES, ...PICKAXES, ...MATERIALS);

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]));
export const TYPE_NAME = { rod: "Cần câu", bait: "Mồi câu", axe: "Rìu", pickaxe: "Cúp", material: "Nguyên liệu" };
// Dụng cụ có độ bền, mỗi loại chỉ mua được 1 cái
export const isTool = i => i.type === "rod" || i.type === "axe" || i.type === "pickaxe";
// Chỉ vật phẩm có giá mới bán trong cửa hàng (nguyên liệu thì không)
export const SHOP_POOL = ITEMS.filter(i => i.price);

// Bỏ dấu + chữ thường để so khớp tên người chơi gõ tay
export const normalize = s =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

export function findItem(input) {
  const q = String(input || "").trim();
  if (ITEM_BY_ID[q]) return ITEM_BY_ID[q];
  const n = normalize(q);
  return ITEMS.find(i => normalize(i.name) === n) || null;
}

// ---------- Cửa hàng đổi hàng mỗi giờ ----------
// Hàng của mỗi giờ được chọn bằng bộ số ngẫu nhiên cố định theo số giờ,
// nên Discord và web luôn thấy đúng 4 món giống nhau mà không cần lưu vào database.

const HOUR = 3600e3;
const SHOP_SIZE = 8; // số món ngẫu nhiên mỗi giờ
// 2 món rẻ nhất luôn có mặt ở ô 1 và 2 để người chơi luôn có đồ để bắt đầu câu cá
const FIXED_IDS = ["rod_dry_branch", "bait_bread"];

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shopForHour(hour) {
  const rng = mulberry32(Math.imul(hour, 2654435761) ^ 0x4e455855); // "NEXU"
  for (let i = 0; i < 4; i++) rng(); // bỏ vài số đầu cho các giờ liền kề khác nhau rõ rệt
  // Có thể trùng lặp vì mỗi ô được chọn độc lập
  return Array.from({ length: SHOP_SIZE }, (_, i) => ({ slot: FIXED_IDS.length + i + 1, item: SHOP_POOL[Math.floor(rng() * SHOP_POOL.length)], fixed: false }));
}

export function currentShop(now = Date.now()) {
  const hour = Math.floor(now / HOUR);
  const fixed = FIXED_IDS.map((id, i) => ({ slot: i + 1, item: ITEM_BY_ID[id], fixed: true }));
  return { hour, refreshAt: (hour + 1) * HOUR, slots: [...fixed, ...shopForHour(hour)] };
}

// ---------- Hiển thị ----------

export const rarityText = list => list.map(r => `${RARITY[r].e} ${RARITY[r].n}`).join(", ");

// own = { qty, durability } nếu người chơi đang có vật phẩm
export function itemEmbed(item, own) {
  const fields = [];
  if (isTool(item)) {
    fields.push({ name: "✨ Buff", value: item.buff, inline: true });
    fields.push({ name: "🛡️ Độ bền", value: own ? `${own.durability}/${item.durability}` : String(item.durability), inline: true });
    if (item.mines) fields.push({ name: "⛏️ Có thể đào", value: rarityText(item.mines) });
  } else if (item.type === "bait") {
    fields.push({ name: "🎯 Thu hút", value: rarityText(item.attracts) });
    fields.push({ name: "🎒 Số lượng", value: String(own ? own.qty : 0), inline: true });
  } else {
    fields.push({ name: "🏷️ Độ hiếm", value: rarityText([item.rarity]), inline: true });
    fields.push({ name: "🎒 Số lượng", value: String(own ? own.qty : 0), inline: true });
  }
  if (item.special) fields.push({ name: "💫 Đặc biệt", value: item.special });
  const COLOR = { rod: 0x3b82f6, bait: 0x84cc16, axe: 0x65a30d, pickaxe: 0x94a3b8, material: 0x14b8a6 };
  return {
    title: `${item.icon} ${item.name}`,
    description: `*“${item.desc}”*`,
    color: COLOR[item.type] || 0x35c4dc,
    fields,
    footer: { text: item.price ? `${TYPE_NAME[item.type]} • Giá gốc ${item.price.toLocaleString("vi-VN")} Token Cá` : TYPE_NAME[item.type] },
  };
}
