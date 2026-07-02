(function () {
  const screen = document.querySelector(".screen");
  const voiceButton = document.querySelector(".voice-hotspot");
  const live = document.querySelector(".sr-live");
  const chatWindow = document.querySelector(".chat-window");
  const assistantMessageRow = document.querySelector(".assistant-message-row");
  const assistantStream = document.querySelector(".assistant-stream");
  const userStream = document.querySelector(".user-stream");
  const cards = document.querySelector(".dynamic-cards");
  const choiceStage = document.querySelector(".choice-stage");
  const orderStage = document.querySelector(".order-stage");
  const modalLayer = document.querySelector(".modal-layer");
  const milkTeaDemo = document.querySelector(".demo-milk-tea");
  const versionButtons = document.querySelectorAll(".version-btn");
  const callEndButton = document.querySelector(".call-end-button");
  const callEndLabel = document.querySelector(".call-end-label");
  const comparisonPanel = document.querySelector(".comparison-panel");
  const comparisonImage = document.querySelector(".comparison-image");

  const comparisonImages = {
    recommend: "./assets/comparison-recommend-online.png",
    spec: "./assets/comparison-spec-online.png",
    required: "./assets/comparison-spec-online.png",
    order: "./assets/comparison-order-online.png",
    payment: "./assets/comparison-payment-online.png",
  };

  const welcomeText = "下午好，为您推荐以下美食，你也可以跟我说想吃什么";
  const beefProducts = [
    { shop: "马布尔莱斯", name: "正宗过油肉拌面", sale: "月售 700+", fee: "配送 ¥7", time: "39分钟", distance: "4.6km", desc: "望京新疆菜人气榜第1名", price: "14.8", saved: "约省19元", originalPrice: "¥33.8", image: "./assets/product-online-noodle.png" },
    { shop: "台客厚甲", name: "排骨香肠双拼饭", sale: "月售 39", fee: "配送 ¥0.9", time: "41分钟", distance: "4.8km", desc: "台湾饭人气推荐", price: "23.3", saved: "约省27.8元", originalPrice: "¥51", image: "./assets/product-online-ribs-sausage.png" },
    { shop: "粤家庄·粤菜小馆", name: "烧鸭叉烧双拼饭", sale: "月售 200+", fee: "免配送费", feeHighlight: true, time: "35分钟", distance: "1.4km", desc: "2026年上榜餐厅", price: "24.8", saved: "约省19.2元", originalPrice: "¥44", image: "./assets/product-online-roast-duck.png" },
  ];
  const milkTeaProducts = [
    { shop: "茉酸奶", name: "海红山楂酸奶奶昔", sale: "月售 200+", fee: "配送 ¥0.1", time: "25分钟", distance: "1.5km", desc: "最近24小时50+人下单", price: "13", saved: "约省9元", originalPrice: "¥22", image: "./assets/product-milk-yogurt-hawthorn.png" },
    { shop: "茉酸奶", name: "原创牛油果酸奶奶昔", sale: "月售 500+", fee: "配送 ¥0.1", time: "25分钟", distance: "1.5km", desc: "最近24小时50+人下单", price: "18", saved: "约省9元", originalPrice: "¥27", image: "./assets/product-milk-yogurt-avocado.png" },
    { shop: "茶百道", name: "杨枝甘露", sale: "月售 400+", fee: "配送 ¥0.2", time: "28分钟", distance: "1.4km", desc: "大众点评高分店铺", price: "11", saved: "约省9元", originalPrice: "¥20", image: "./assets/product-milk-mango-pomelo.png" },
  ];

  const chatState = {
    aiMessage: null,
    userMessage: null,
  };
  const streamTimers = {
    ai: 0,
    user: 0,
  };
  let recognition = null;
  let recognizedText = "";
  let currentProducts = beefProducts;
  let selectedProduct = null;
  let selectedSpecSummary = "";
  let selectedRequiredSummary = "需要餐具";
  let stage = "recommend";
  let deliveryAddress = "融新科技中心-B座 1楼桌上<br />19805185889 黄先生";
  let deliveryTime = "立即配送 15:25";
  let demoVersion = "press";
  let isVoiceCallActive = false;
  let voicePressStartY = 0;
  let activeVoicePointerId = null;
  let isVoiceCanceling = false;
  let voiceChatSnapshot = null;
  let microphoneStream = null;
  let microphonePermissionPromise = null;
  let microphonePermissionAttempted = false;
  let isPressRecognitionSessionActive = false;
  let recognitionResultCount = 0;
  let voiceResultStartIndex = 0;

  function announce(text) {
    live.textContent = text;
  }

  function setComparisonStage(stageName) {
    const imageSource = comparisonImages[stageName];
    comparisonPanel.classList.toggle("is-hidden", !imageSource);
    if (imageSource) comparisonImage.src = imageSource;
    else comparisonImage.removeAttribute("src");
  }

  function applyDemoVersion(version) {
    const previousVersion = demoVersion;
    demoVersion = version === "voice" ? "voice" : "press";
    screen.classList.toggle("is-voice-version", demoVersion === "voice");
    screen.classList.remove("is-call-ended");
    callEndButton.disabled = false;
    callEndLabel.textContent = "挂断通话";
    callEndButton.setAttribute("aria-label", "挂断电话");
    voiceButton.disabled = demoVersion === "voice";
    voiceButton.setAttribute("aria-hidden", String(demoVersion === "voice"));
    versionButtons.forEach((button) => {
      const isActive = button.dataset.version === demoVersion;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
    if (demoVersion === "voice") {
      voiceButton.classList.remove("is-listening");
      if (previousVersion !== "voice") {
        isPressRecognitionSessionActive = false;
        try {
          recognition?.abort();
        } catch (_) {
          recognition = null;
        }
        recognition = null;
        setMicrophoneEnabled(false);
        startVoiceCall();
      }
    } else if (previousVersion === "voice") {
      stopVoiceCall(false);
    }
  }

  function emitOrderIntent(type, payload) {
    screen.dispatchEvent(
      new CustomEvent("voice-order:intent", {
        bubbles: true,
        detail: { type, payload },
      }),
    );
  }

  function speak(text) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "zh-CN";
    utterance.rate = 1;
    window.speechSynthesis.speak(utterance);
  }

  function renderChatState() {
    assistantStream.textContent = chatState.aiMessage || "";
    userStream.textContent = chatState.userMessage || "";
    assistantStream.classList.toggle("is-visible", Boolean(chatState.aiMessage));
    assistantMessageRow.classList.toggle("is-visible", Boolean(chatState.aiMessage));
    userStream.classList.toggle("is-visible", Boolean(chatState.userMessage));
    chatWindow.classList.toggle("has-user-message", Boolean(chatState.userMessage));
    window.requestAnimationFrame(() => {
      syncChatLayout();
      chatWindow.scrollTop = chatWindow.scrollHeight;
    });
    screen.dispatchEvent(
      new CustomEvent("voice-order:chat-state", {
        detail: { ...chatState },
      }),
    );
  }

  function syncChatLayout() {
    const contentTop = Math.ceil(chatWindow.offsetTop + chatWindow.offsetHeight + 12);
    screen.style.setProperty("--content-top", `${contentTop}px`);
  }

  function setChatMessage(role, text) {
    if (role === "ai") chatState.aiMessage = text || null;
    if (role === "user") chatState.userMessage = text || null;
    renderChatState();
  }

  function clearStream(role) {
    window.clearInterval(streamTimers[role]);
    streamTimers[role] = 0;
  }

  function startNewConversation() {
    clearStream("ai");
    clearStream("user");
    window.speechSynthesis?.cancel();
    chatState.aiMessage = null;
    chatState.userMessage = null;
    renderChatState();
  }

  function streamInto(node, text, options = {}) {
    const role = node === assistantStream ? "ai" : "user";
    clearStream(role);
    if (options.speak) speak(text);
    if (!text) {
      setChatMessage(role, null);
      options.done?.();
      return;
    }
    let index = 1;
    setChatMessage(role, text.slice(0, index));
    streamTimers[role] = window.setInterval(() => {
      index += 1;
      setChatMessage(role, text.slice(0, index));
      if (index >= text.length) {
        clearStream(role);
        options.done?.();
      }
    }, options.speed || 55);
  }

  function productShortName(name) {
    return name;
  }

  function isDrinkProduct(product) {
    return /奶茶|奶绿|波波|珍珠|奶昔|酸奶|杨枝甘露/.test(product.name);
  }

  function setDialProducts(products) {
    screen.classList.remove("is-confirming", "is-order", "is-payment", "is-delivery");
    screen.classList.add("is-product-dial");
    const buttons = [...document.querySelectorAll(".quick")];
    const gap = 10;
    const totalWidth = 658;
    const minimumWidth = 150;
    const dialLabels = ["第一个", "第二个", "第三个"];
    const weights = products.map(() => 1);
    const weightTotal = weights.reduce((total, weight) => total + weight, 0);
    const distributableWidth = totalWidth - gap * (buttons.length - 1) - minimumWidth * buttons.length;
    let nextLeft = 46;
    buttons.forEach((button, index) => {
      const product = products[index];
      const width = index === buttons.length - 1
        ? 46 + totalWidth - nextLeft
        : Math.round(minimumWidth + distributableWidth * (weights[index] / weightTotal));
      button.style.setProperty("--dial-left", `${nextLeft}px`);
      button.style.setProperty("--dial-width", `${width}px`);
      nextLeft += width + gap;
      button.style.display = "";
      button.dataset.dish = product.name;
      button.dataset.index = String(index);
      button.dataset.action = "select-product";
      button.setAttribute("aria-label", `选择${product.name}`);
      button.querySelector(".dial-num").textContent = String(index + 1);
      button.querySelector(".dial-name").textContent = dialLabels[index] || `第${index + 1}个`;
    });
  }

  function setConfirmDial() {
    screen.classList.remove("is-product-dial");
    screen.classList.add("is-confirming");
    screen.classList.remove("is-order");
    const buttons = document.querySelectorAll(".quick");
    const actions = [
      { num: "1", name: "取消", action: "cancel-selection" },
      { num: "2", name: "确认规格", action: "confirm-spec" },
    ];
    buttons.forEach((button, index) => {
      const action = actions[index];
      if (!action) {
        button.style.display = "none";
        return;
      }
      button.style.display = "";
      button.dataset.action = action.action;
      button.dataset.dish = action.name;
      button.removeAttribute("data-index");
      button.setAttribute("aria-label", action.name);
      button.querySelector(".dial-num").textContent = action.num;
      button.querySelector(".dial-name").textContent = action.name;
    });
  }

  function setRequiredDial() {
    screen.classList.remove("is-product-dial");
    screen.classList.add("is-confirming");
    screen.classList.remove("is-order");
    const buttons = document.querySelectorAll(".quick");
    const actions = [
      { num: "1", name: "返回规格", action: "back-to-spec-choice" },
      { num: "2", name: "确认必选品", action: "confirm-selection" },
    ];
    buttons.forEach((button, index) => {
      const action = actions[index];
      if (!action) {
        button.style.display = "none";
        return;
      }
      button.style.display = "";
      button.dataset.action = action.action;
      button.dataset.dish = action.name;
      button.removeAttribute("data-index");
      button.setAttribute("aria-label", action.name);
      button.querySelector(".dial-num").textContent = action.num;
      button.querySelector(".dial-name").textContent = action.name;
    });
  }

  function setOrderDial() {
    screen.classList.remove("is-product-dial");
    screen.classList.add("is-order");
    screen.classList.remove("is-confirming", "is-payment", "is-delivery");
    const buttons = document.querySelectorAll(".quick");
    const actions = [
      { num: "1", name: "返回", action: "back-to-spec" },
      { num: "2", name: "去支付", action: "submit-order" },
    ];
    buttons.forEach((button, index) => {
      const action = actions[index];
      if (!action) {
        button.style.display = "none";
        return;
      }
      button.style.display = "";
      button.dataset.action = action.action;
      button.dataset.dish = action.name;
      button.removeAttribute("data-index");
      button.setAttribute("aria-label", action.name);
      button.querySelector(".dial-num").textContent = action.num;
      button.querySelector(".dial-name").textContent = action.name;
    });
  }

  function setPaymentDial() {
    screen.classList.remove("is-product-dial");
    screen.classList.add("is-payment");
    screen.classList.remove("is-confirming", "is-order", "is-delivery");
    const buttons = document.querySelectorAll(".quick");
    const actions = [
      { num: "1", name: "取消订单", action: "cancel-pay" },
      { num: "2", name: "确认支付", action: "confirm-pay" },
    ];
    buttons.forEach((button, index) => {
      const action = actions[index];
      if (!action) {
        button.style.display = "none";
        return;
      }
      button.style.display = "";
      button.dataset.action = action.action;
      button.dataset.dish = action.name;
      button.removeAttribute("data-index");
      button.setAttribute("aria-label", action.name);
      button.querySelector(".dial-num").textContent = action.num;
      button.querySelector(".dial-name").textContent = action.name;
    });
  }

  function setCanceledDial() {
    screen.classList.remove("is-product-dial");
    screen.classList.add("is-payment");
    screen.classList.remove("is-confirming", "is-order", "is-delivery");
    document.querySelectorAll(".quick").forEach((button, index) => {
      if (index > 0) {
        button.style.display = "none";
        return;
      }
      button.style.display = "";
      button.dataset.action = "back-from-canceled";
      button.dataset.dish = "返回";
      button.removeAttribute("data-index");
      button.setAttribute("aria-label", "返回");
      button.querySelector(".dial-num").textContent = "1";
      button.querySelector(".dial-name").textContent = "返回";
    });
  }

  function setDeliveryDial() {
    screen.classList.remove("is-product-dial");
    screen.classList.add("is-delivery");
    screen.classList.remove("is-confirming", "is-order", "is-payment");
    document.querySelectorAll(".quick").forEach((button) => {
      button.style.display = "none";
    });
  }

  function renderProductCard(product, index, interactive = true) {
    const displayPrice = Number(product.price).toFixed(1);
    const [priceMajor, priceDecimal] = displayPrice.split(".");
    const cardTypeClass = milkTeaProducts.includes(product) ? " is-milk-card" : "";
    const accessibility = interactive
      ? `role="button" tabindex="0" data-index="${index}" aria-label="选择${product.name}"`
      : 'aria-label="当前选择商品"';
    return `
      <article class="dynamic-card${cardTypeClass}${interactive ? "" : " selected-choice-product"}" ${accessibility}>
        <div class="dynamic-thumb-wrap">
          <img class="dynamic-thumb" src="${product.image}" alt="${product.name}" />
          ${interactive ? `<span class="card-index-badge" aria-hidden="true">${index + 1}</span>` : ""}
        </div>
        <div class="dynamic-info">
          <h2 class="dynamic-title"><span class="dynamic-shop-name">${product.shop}</span><span class="dynamic-divider">｜</span><span class="dynamic-product-name">${product.name}</span></h2>
          <div class="dynamic-meta">
            <div class="dynamic-meta-row dynamic-meta-row--triple" aria-label="配送费 配送时间 配送距离"><strong class="${product.feeHighlight ? "is-highlight" : ""}">${product.fee}</strong><span>${product.time}</span><span>${product.distance}</span></div>
          </div>
          <p class="dynamic-desc">${product.desc}</p>
          <div class="dynamic-price-row">
            <span class="dynamic-currency">¥</span><span class="dynamic-price-major">${priceMajor}</span><span class="dynamic-price-decimal">.${priceDecimal}</span>
            ${product.saved ? `<span class="dynamic-saved">${product.saved}</span>` : ""}
          </div>
        </div>
      </article>
    `;
  }

  function renderCards(products) {
    currentProducts = products;
    stage = "recommend";
    setComparisonStage(stage);
    selectedProduct = null;
    choiceStage.classList.remove("is-visible");
    orderStage.classList.remove("is-visible");
    cards.innerHTML = products.map((product, index) => renderProductCard(product, index)).join("");
    cards.classList.add("is-visible");
    setDialProducts(products);
  }

  function selectedSpecText(product) {
    if (selectedSpecSummary) return `${selectedSpecSummary}、${selectedRequiredSummary}`;
    const spec = product.spec || "标准";
    const sugar = isDrinkProduct(product) ? "常规糖" : "正常口味";
    const cup = isDrinkProduct(product) ? "标准杯(500ml)" : "标准份";
    const stateText = isDrinkProduct(product) ? "冰" : "热食";
    const ice = isDrinkProduct(product) ? "推荐冰" : "推荐";
    return `${spec}、${sugar}、${cup}、${stateText}、${ice}、${selectedRequiredSummary}`;
  }

  function syncSelectedSpecSummary() {
    const activeOptions = [...choiceStage.querySelectorAll(".spec-drawer .spec-chip.is-active")].map((chip) =>
      chip.childNodes[0].textContent.trim(),
    );
    selectedSpecSummary = activeOptions.join("、");
    const summary = choiceStage.querySelector(".spec-summary");
    if (summary) summary.textContent = `已选规格：${selectedSpecSummary}`;
  }

  function syncRequiredSummary() {
    const active = choiceStage.querySelector(".required-drawer .spec-chip.is-active");
    selectedRequiredSummary = active?.childNodes[0].textContent.trim() || "需要餐具";
    const summary = choiceStage.querySelector(".required-summary");
    if (summary) summary.textContent = `已选必选品：${selectedRequiredSummary}`;
  }

  function showSpecDrawer() {
    stage = "spec";
    setComparisonStage(stage);
    choiceStage.querySelector(".spec-drawer")?.classList.add("is-expanded");
    choiceStage.querySelector(".required-drawer")?.classList.remove("is-expanded");
    const specStatus = choiceStage.querySelector(".spec-drawer .drawer-status");
    const requiredStatus = choiceStage.querySelector(".required-drawer .drawer-status");
    if (specStatus) {
      specStatus.textContent = "请选择";
      specStatus.classList.remove("is-confirmed");
    }
    if (requiredStatus) requiredStatus.textContent = "确认规格后选择";
    setConfirmDial();
    choiceStage.scrollTo({ top: 0, behavior: "smooth" });
  }

  function confirmSpecSelection() {
    if (!selectedProduct) return;
    syncSelectedSpecSummary();
    stage = "required";
    setComparisonStage(stage);
    choiceStage.querySelector(".spec-drawer")?.classList.remove("is-expanded");
    choiceStage.querySelector(".required-drawer")?.classList.add("is-expanded");
    const specStatus = choiceStage.querySelector(".spec-drawer .drawer-status");
    const requiredStatus = choiceStage.querySelector(".required-drawer .drawer-status");
    if (specStatus) {
      specStatus.textContent = selectedSpecSummary || "已确认";
      specStatus.classList.add("is-confirmed");
    }
    if (requiredStatus) requiredStatus.textContent = "请选择";
    setRequiredDial();
    const requiredDrawer = choiceStage.querySelector(".required-drawer");
    choiceStage.scrollTo({ top: requiredDrawer?.offsetTop || 0, behavior: "smooth" });
    streamInto(assistantStream, "规格已确认，请选择必选品：餐具。", { speed: 42, speak: true });
    announce("规格已确认，请选择餐具");
    emitOrderIntent("spec-confirmed", { product: selectedProduct, spec: selectedSpecSummary });
  }

  function specGroupsFor(product) {
    if (isDrinkProduct(product)) {
      return [
        { label: "规格", options: [{ text: "标准", active: true }, { text: "加大杯", price: "¥3" }] },
        { label: "甜度", options: [{ text: "常规糖", active: true }, { text: "真0卡糖(免费)" }] },
        { label: "杯型", options: [{ text: "标准杯(500ml)", active: true }, { text: "超大杯(冷650ml)", price: "¥3" }] },
        { label: "状态", options: [{ text: "冰", active: true }, { text: "少冰" }, { text: "温" }] },
        { label: "冰量", options: [{ text: "推荐", active: true }, { text: "少冰" }, { text: "少少冰" }] },
      ];
    }
    return [
      { label: "规格", options: [{ text: "标准份", active: true }, { text: "加饭", price: "¥2" }] },
      { label: "口味", options: [{ text: "正常口味", active: true }, { text: "少盐" }, { text: "微辣" }] },
      { label: "温度", options: [{ text: "热食", active: true }, { text: "常温" }] },
    ];
  }

  function requiredGroupsFor() {
    return [
      { label: "餐具（必选）", options: [{ text: "需要餐具", active: true }, { text: "不需要餐具" }] },
    ];
  }

  function renderSpecOptions(groups) {
    return groups
      .map(
        (group) => `
          <div class="spec-group">
            <p class="spec-label">${group.label}</p>
            <div class="spec-options">
              ${group.options
                .map(
                  (option) => `
                    <button class="spec-chip${option.active ? " is-active" : ""}" type="button">
                      ${option.text}${option.price ? `<em>${option.price}</em>` : ""}
                    </button>
                  `,
                )
                .join("")}
            </div>
          </div>
        `,
      )
      .join("");
  }

  function renderChoiceStage(product) {
    const groups = specGroupsFor(product);
    selectedSpecSummary = "";
    selectedRequiredSummary = "需要餐具";
    choiceStage.innerHTML = `
      ${renderProductCard(product, 0, false)}
      <section class="choice-drawer spec-drawer is-expanded">
        <header class="drawer-header">
          <div><span class="drawer-step">1</span><h2>确认规格</h2></div>
          <p class="drawer-status">请选择</p>
        </header>
        <div class="drawer-body">
          <h2 class="spec-title">${product.name}</h2>
          ${renderSpecOptions(groups)}
          <p class="spec-summary">已选规格：${selectedSpecText(product)}</p>
          <div class="spec-footer">
            <span class="spec-total">合计 ¥<b>${product.price}</b></span>
          </div>
        </div>
      </section>
      <section class="choice-drawer required-drawer">
        <header class="drawer-header">
          <div><span class="drawer-step">2</span><h2>选择必选品</h2></div>
          <p class="drawer-status">确认规格后选择</p>
        </header>
        <div class="drawer-body">
          ${renderSpecOptions(requiredGroupsFor(product))}
          <p class="required-summary">已选必选品：需要餐具</p>
          <div class="spec-footer">
            <span class="spec-total">合计 ¥<b>${product.price}</b></span>
          </div>
        </div>
      </section>
    `;
    choiceStage.scrollTop = 0;
    choiceStage.classList.add("is-visible");
    orderStage.classList.remove("is-visible");
    cards.classList.remove("is-visible");
    syncSelectedSpecSummary();
  }

  function selectProduct(product, options = {}) {
    selectedProduct = product;
    stage = "spec";
    setComparisonStage(stage);
    renderChoiceStage(product);
    setConfirmDial();
    if (options.fromDial) {
      startNewConversation();
      streamInto(userStream, `我已选择${product.name}`, {
        speed: 36,
        done: () => {
          streamInto(assistantStream, `您已选择${product.name}，请您确认商品规格`, { speed: 42, speak: true });
        },
      });
    } else {
      const reply = `好的，已为您选择${product.name}，请先确认商品规格`;
      streamInto(assistantStream, reply, { speed: 42, speak: true });
    }
    announce(`已选择${product.name}`);
    emitOrderIntent("product-selected", { product });
  }

  function cancelSelection() {
    stage = "recommend";
    setComparisonStage(stage);
    selectedProduct = null;
    choiceStage.classList.remove("is-visible");
    orderStage.classList.remove("is-visible");
    cards.classList.add("is-visible");
    setDialProducts(currentProducts);
    streamInto(assistantStream, "已取消选择，您可以重新选择商品。", { speed: 45, speak: true });
    emitOrderIntent("selection-cancel", {});
  }

  function renderOrderStage(product) {
    choiceStage.classList.remove("is-visible");
    cards.classList.remove("is-visible");
    const total = (Number(product.price) + 2.9 + 2).toFixed(1);
    orderStage.innerHTML = `
      <section class="order-card">
        <div class="order-shop-row">
          <div class="order-shop">${product.shop}</div>
          <div class="delivery-type">外卖配送</div>
        </div>

        <div class="order-item">
          <img class="order-thumb" src="${product.image}" alt="${product.name}" />
          <div class="order-item-main">
            <h3 class="order-item-title">${product.name}</h3>
            <p class="order-quantity">x1</p>
            <p class="order-spec-line">
              <span>${selectedSpecText(product)}</span>
              <button class="edit-btn" type="button" data-modal="spec" aria-label="编辑规格"></button>
            </p>
          </div>
          <div class="order-price">¥${product.price}</div>
        </div>

        <div class="order-separator"></div>

        <div class="order-info-row">
          <div class="order-info-label">配送至</div>
          <div class="order-info-value">${deliveryAddress}</div>
          <button class="edit-btn" type="button" data-modal="address" aria-label="编辑配送地址"></button>
        </div>
        <div class="order-info-row">
          <div class="order-info-label">时间</div>
          <div class="order-info-value">${deliveryTime}</div>
          <button class="edit-btn" type="button" data-modal="time" aria-label="编辑配送时间"></button>
        </div>
        <div class="order-total-row">
          <div class="order-info-label">总计</div>
          <div class="order-total-meta">含配送费 ¥2.9 含打包费 ¥2.0<br />含神券 ¥17 已省 ¥23.0</div>
          <div class="order-total-price">¥${total}</div>
          <div class="order-total-chevron">›</div>
        </div>
      </section>
    `;
    orderStage.scrollTop = 0;
    orderStage.classList.add("is-visible");
  }

  function closeModal() {
    modalLayer.classList.remove("is-visible", "is-spec-modal", "is-address-modal", "is-time-modal");
    modalLayer.style.transform = "";
    modalLayer.innerHTML = "";
  }

  function alignModalToScreen() {
    if (!modalLayer.classList.contains("is-visible")) return;
    modalLayer.style.transform = "";
    const screenRect = screen.getBoundingClientRect();
    const layerRect = modalLayer.getBoundingClientRect();
    const matrix = new DOMMatrixReadOnly(getComputedStyle(screen).transform);
    const scale = matrix.a || 1;
    const dx = (screenRect.left - layerRect.left) / scale;
    const dy = (screenRect.top - layerRect.top) / scale;
    modalLayer.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  function showModal(type) {
    screen.scrollIntoView({ block: "start", inline: "nearest" });
    modalLayer.classList.add("is-visible", type);
    requestAnimationFrame(() => {
      alignModalToScreen();
      requestAnimationFrame(alignModalToScreen);
    });
  }

  function openSpecModal() {
    if (!selectedProduct) return;
    modalLayer.innerHTML = `
      <div class="modal-backdrop"></div>
      <section class="modal-sheet">
        <button class="modal-close" type="button" aria-label="关闭"></button>
        <h2 class="modal-title">修改规格</h2>
        <section class="spec-panel">
          <h2 class="spec-title">${selectedProduct.name}</h2>
          ${renderSpecOptions(specGroupsFor(selectedProduct))}
          <p class="spec-summary">已选规格：${selectedSpecText(selectedProduct)}</p>
        </section>
        <button class="modal-confirm" type="button" data-modal-confirm="spec">确认</button>
      </section>
    `;
    showModal("is-spec-modal");
    syncModalSpecSummary();
  }

  function syncModalSpecSummary() {
    const activeOptions = [...modalLayer.querySelectorAll(".spec-chip.is-active")].map((chip) =>
      chip.childNodes[0].textContent.trim(),
    );
    const summary = activeOptions.join("、").replace("是", "需要餐具").replace("否", "不需要餐具");
    const summaryNode = modalLayer.querySelector(".spec-summary");
    if (summaryNode) summaryNode.textContent = `已选规格：${summary}`;
    return summary;
  }

  function openAddressModal() {
    modalLayer.innerHTML = `
      <div class="modal-backdrop"></div>
      <section class="modal-sheet">
        <button class="modal-close" type="button" aria-label="关闭"></button>
        <h2 class="modal-title">请选择地址</h2>
        <div class="address-list">
          ${[
            ["家", "南湖东园二区-201号楼-3单元", "杜 先生 188****0000"],
            ["外卖柜", "美团-融新科技中心AB座中间外卖柜", "杜 先生 188****0000"],
            ["", "美团-融新科技中心B座一楼大厅餐桌", "杜 先生 188****0000"],
            ["", "美团-融新科技中心B座一楼大厅餐桌", "杜 先生 188****0000"],
            ["", "美团-融新科技中心B座一楼大厅餐桌", "杜 先生 188****0000"],
          ]
            .map(
              ([tag, title, sub], index) => `
                <button class="address-item${index === 1 ? " is-active" : ""}" type="button" data-address="${title}">
                  <span class="address-radio"></span>
                  <span class="address-main">
                    <p class="address-title">${tag ? `<span class="address-tag">${tag}</span>` : ""}${title}</p>
                    <p class="address-sub">${sub}</p>
                  </span>
                  <span class="edit-btn" aria-hidden="true"></span>
                </button>
              `,
            )
            .join("")}
        </div>
        <button class="address-add" type="button">⊕ 新增收货地址</button>
      </section>
    `;
    showModal("is-address-modal");
  }

  function openTimeModal() {
    modalLayer.innerHTML = `
      <div class="modal-backdrop"></div>
      <section class="modal-sheet">
        <button class="modal-close" type="button" aria-label="关闭"></button>
        <h2 class="modal-title">选择预计送达时间</h2>
        <div class="time-modal-body">
          <div class="time-days">
            <button class="time-day is-active" type="button">今天（周三）</button>
            <button class="time-day" type="button">明天（周四）</button>
            <button class="time-day" type="button">3月21日（周五）</button>
          </div>
          <div class="time-slots">
            ${[
              "立即送出（配送约¥1.0）",
              "20:00-20:40（配送约¥1.0）",
              "20:40-21:00（配送约¥1.0）",
              "21:00-21:20（配送约¥1.0）",
              "21:20-21:40（配送约¥1.0）",
            ]
              .map(
                (slot, index) => `
                  <button class="time-slot${index === 0 ? " is-active" : ""}" type="button" data-time="${index === 0 ? "立即配送 15:25" : slot.split("（")[0]}">
                    <span>${slot}</span>${index === 0 ? '<span class="time-check">✓</span>' : ""}
                  </button>
                `,
              )
              .join("")}
          </div>
        </div>
      </section>
    `;
    showModal("is-time-modal");
  }

  function confirmSelection() {
    if (!selectedProduct) return;
    syncRequiredSummary();
    stage = "order";
    setComparisonStage(stage);
    renderOrderStage(selectedProduct);
    setOrderDial();
    streamInto(assistantStream, "您已选择必选品，请您最后核对订单信息。", { speed: 45, speak: true });
    emitOrderIntent("order-confirm-page", { product: selectedProduct });
  }

  function backToSpec() {
    if (!selectedProduct) return;
    renderChoiceStage(selectedProduct);
    showSpecDrawer();
    streamInto(assistantStream, `好的，请重新确认${selectedProduct.name}的商品规格`, { speed: 42, speak: true });
  }

  function orderTotal(product) {
    return (Number(product.price) + 2.9 + 2).toFixed(1);
  }

  function renderPaymentStage(product) {
    if (!selectedProduct) return;
    setComparisonStage("payment");
    const total = orderTotal(product);
    choiceStage.classList.remove("is-visible");
    cards.classList.remove("is-visible");
    orderStage.innerHTML = `
      <section class="pay-page">
        <div class="pay-order-topbar">
          <h2>订单</h2>
          <span>订单详情</span>
        </div>
        <div class="pay-order-summary">
          <p>交易剩余时间 14:05</p>
          <strong><small>¥</small>${total}</strong>
        </div>

        <p class="pay-section-label">支付方式</p>
        <div class="pay-card pay-meituan-card">
          <div class="pay-meituan-brand">
            <img class="pay-brand-image" src="./assets/pay-meituan-ref.png" alt="" aria-hidden="true" />
            <span class="pay-name">美团支付</span>
          </div>
          <button class="pay-bank-row pay-method" type="button" data-pay-method="中信银行储蓄卡">
            <span class="pay-name">中信银行储蓄卡 (4729)</span>
            <span class="pay-discount">-¥0.40</span>
            <span class="pay-radio"></span>
          </button>
          <button class="pay-switch-card" type="button">
            <span>换卡支付，支持境内境外卡</span><b>›</b>
          </button>
          <button class="pay-help-row" type="button" data-pay-method="找人付">
            <span class="pay-name">找人付</span>
            <span class="pay-help-action">去分享
              <svg class="pay-help-share-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M14.5 4h3.25A2.25 2.25 0 0 1 20 6.25v11.5A2.25 2.25 0 0 1 17.75 20H6.25A2.25 2.25 0 0 1 4 17.75V6.25A2.25 2.25 0 0 1 6.25 4H9.5M12 14V2m0 0L8.5 5.5M12 2l3.5 3.5" />
              </svg>
            </span>
          </button>
        </div>

        <p class="pay-section-label">其他支付方式</p>
        <div class="pay-card pay-other-card">
          <button class="pay-option pay-method is-active" type="button" data-pay-method="微信支付">
            <img class="pay-brand-image" src="./assets/pay-wechat-ref.png" alt="" aria-hidden="true" />
            <span class="pay-name">微信支付</span>
            <span class="pay-check">✓</span>
          </button>
          <button class="pay-option pay-method" type="button" data-pay-method="Apple Pay">
            <img class="pay-brand-image pay-brand-apple" src="./assets/pay-apple-ref.png" alt="" aria-hidden="true" />
            <span class="pay-name pay-name-with-union">Apple Pay <img class="pay-union-mini-image" src="./assets/pay-union-mini-ref.png" alt="" aria-hidden="true" /></span>
            <span class="pay-radio"></span>
          </button>
          <button class="pay-option pay-method" type="button" data-pay-method="云闪付">
            <img class="pay-brand-image" src="./assets/pay-union-ref.png" alt="" aria-hidden="true" />
            <span class="pay-name pay-name-with-union">云闪付 <img class="pay-union-mini-image" src="./assets/pay-union-mini-ref.png" alt="" aria-hidden="true" /></span>
            <span class="pay-radio"></span>
          </button>
          <button class="pay-option pay-method" type="button" data-pay-method="支付宝支付">
            <img class="pay-brand-image" src="./assets/pay-alipay-ref.png" alt="" aria-hidden="true" />
            <span class="pay-name">支付宝支付</span>
            <span class="pay-radio"></span>
          </button>
        </div>
      </section>
    `;
    orderStage.scrollTop = 0;
    orderStage.classList.add("is-visible");
  }

  function goPay() {
    if (!selectedProduct) return;
    stage = "payment";
    renderPaymentStage(selectedProduct);
    setPaymentDial();
    streamInto(assistantStream, `请确认支付${orderTotal(selectedProduct)}元，支付完成后为您安排配送。`, { speed: 45, speak: true });
    emitOrderIntent("payment-page", { product: selectedProduct });
  }

  function renderPaymentTimeout(message = "订单支付超时，已取消。") {
    if (!selectedProduct) return;
    stage = "pay-canceled";
    setComparisonStage(stage);
    const total = orderTotal(selectedProduct);
    choiceStage.classList.remove("is-visible");
    cards.classList.remove("is-visible");
    setCanceledDial();
    orderStage.innerHTML = `
      <section class="pay-canceled-page">
        <article class="pay-canceled-card">
          <div class="pay-canceled-head">
            <span class="pay-canceled-icon">×</span>
            <span>已取消</span>
          </div>
          <div class="pay-canceled-line"></div>
          <p class="pay-canceled-shop">${selectedProduct.shop}</p>
          <div class="pay-canceled-item">
            <img src="${selectedProduct.image}" alt="${selectedProduct.name}" />
            <div>
              <h3>${selectedProduct.name}</h3>
              <p>${selectedSpecText(selectedProduct)}</p>
            </div>
            <strong>x1</strong>
          </div>
          <div class="pay-canceled-total">
            <span>总计</span>
            <strong>¥${total}</strong>
          </div>
        </article>
      </section>
    `;
    orderStage.scrollTop = 0;
    orderStage.classList.add("is-visible");
    streamInto(assistantStream, message, { speed: 45, speak: true });
    emitOrderIntent("payment-canceled", { product: selectedProduct, message });
  }

  function showPayAnimation() {
    if (!selectedProduct) return;
    stage = "paying";
    setComparisonStage(stage);
    orderStage.innerHTML = `
      <section class="pay-animation">
        <div class="pay-loader"></div>
        <h2>支付中</h2>
        <p>正在确认支付结果</p>
      </section>
    `;
    document.querySelectorAll(".quick").forEach((button) => {
      button.style.display = "none";
    });
    streamInto(assistantStream, "正在为您支付，请稍候。", { speed: 45, speak: true });
    window.setTimeout(renderPaymentSuccess, 1700);
  }

  function renderPaymentSuccess() {
    if (!selectedProduct) return;
    stage = "payment-success";
    setComparisonStage(stage);
    orderStage.innerHTML = `
      <section class="pay-success-page" role="status" aria-label="支付成功">
        <div class="pay-success-icon" aria-hidden="true">✓</div>
        <h2>支付成功</h2>
      </section>
    `;
    orderStage.scrollTop = 0;
    orderStage.classList.add("is-visible");
    streamInto(assistantStream, "支付成功。", { speed: 45, speak: true });
    emitOrderIntent("payment-success", { product: selectedProduct });
  }

  function submitOrder() {
    goPay();
  }

  function inferProducts(text) {
    if (/奶茶|喝|饮品|茶/.test(text)) return milkTeaProducts;
    return beefProducts;
  }

  function productIndexFromText(text) {
    if (/第?一|1|一个|第一|珍珠|土豆烧牛肉盖饭/.test(text)) return 0;
    if (/第?二|2|两个|第二|芋泥|土豆牛肉拌饭/.test(text)) return 1;
    if (/第?三|3|三个|第三|茉莉|奶绿|番茄/.test(text)) return 2;
    return -1;
  }

  function handleCommandText(text) {
    if (stage === "spec") {
      if (/取消|返回|不要/.test(text)) {
        cancelSelection();
        return;
      }
      if (/确认|确定|可以|就这个|下一步|好了|选好了|2|二/.test(text)) {
        confirmSpecSelection();
        return;
      }
    }

    if (stage === "required") {
      if (/返回|上一步|修改规格|1|一/.test(text)) {
        showSpecDrawer();
        return;
      }
      if (/确认|确定|可以|就这个|下一步|好了|选好了|2|二/.test(text)) {
        confirmSelection();
        return;
      }
    }

    if (stage === "order") {
      if (/返回|修改|上一步|1|一/.test(text)) {
        backToSpec();
        return;
      }
      if (/提交|确认|确定|下单|支付|去支付|2|二/.test(text)) {
        submitOrder();
        return;
      }
    }

    if (stage === "payment") {
      if (/超时|过期/.test(text)) {
        renderPaymentTimeout("订单支付超时，已取消。");
        return;
      }
      if (/取消|取消订单|不要/.test(text)) {
        renderPaymentTimeout("订单已取消。");
        return;
      }
      if (/确认|确认支付|支付|确定|可以|2|二/.test(text)) {
        showPayAnimation();
        return;
      }
    }

    if (stage === "pay-canceled") {
      if (/返回|回去|1|一/.test(text)) {
        confirmSelection();
        return;
      }
    }

    if (stage === "recommend" && /奶茶/.test(text)) {
      renderCards(milkTeaProducts);
      streamInto(assistantStream, "好的，为您推荐三款奶茶。", { speed: 50, speak: true });
      emitOrderIntent("intent-products", { text, products: milkTeaProducts });
      return;
    }

    const productIndex = productIndexFromText(text);
    if (productIndex >= 0 && currentProducts[productIndex]) {
      selectProduct(currentProducts[productIndex]);
      return;
    }

    const products = inferProducts(text);
    const reply = /奶茶|喝|饮品|茶/.test(text)
      ? "好的，为您推荐三款奶茶。"
      : "好的，为您推荐三款符合口味的商品。";
    renderCards(products);
    streamInto(assistantStream, reply, { speed: 50, speak: true });
    emitOrderIntent("intent-products", { text, products });
  }

  function handleUserText(text) {
    startNewConversation();
    streamInto(userStream, text, {
      speed: 45,
      done: () => handleCommandText(text),
    });
  }

  function createRecognition(continuous = false) {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return null;
    const instance = new Recognition();
    instance.lang = "zh-CN";
    instance.interimResults = true;
    instance.continuous = continuous;
    instance.onresult = (event) => {
      recognitionResultCount = event.results.length;
      if (demoVersion === "press" && !voiceButton.classList.contains("is-listening")) return;
      const startIndex = demoVersion === "press" ? voiceResultStartIndex : 0;
      recognizedText = Array.from(event.results)
        .slice(startIndex)
        .map((result) => result[0].transcript)
        .join("");
      setChatMessage("user", recognizedText);
    };
    instance.onerror = () => {};
    return instance;
  }

  function keepPressRecognitionAlive() {
    if (!isPressRecognitionSessionActive || demoVersion !== "press") return;
    window.setTimeout(() => {
      if (!isPressRecognitionSessionActive || demoVersion !== "press" || !recognition) return;
      try {
        recognition.start();
      } catch (_) {
        // The existing recognition session is already active.
      }
    }, 250);
  }

  function setMicrophoneEnabled(enabled) {
    microphoneStream?.getAudioTracks().forEach((track) => {
      track.enabled = enabled;
    });
  }

  function ensureMicrophonePermission() {
    if (microphoneStream?.getAudioTracks().some((track) => track.readyState === "live")) {
      return Promise.resolve(true);
    }
    if (microphonePermissionPromise) return microphonePermissionPromise;
    if (microphonePermissionAttempted) return Promise.resolve(false);

    microphonePermissionAttempted = true;
    if (!navigator.mediaDevices?.getUserMedia) {
      microphonePermissionPromise = Promise.resolve(true);
      return microphonePermissionPromise;
    }

    microphonePermissionPromise = navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        microphoneStream = stream;
        setMicrophoneEnabled(false);
        return true;
      })
      .catch(() => false);
    return microphonePermissionPromise;
  }

  function listenForVoiceCallTurn() {
    if (!isVoiceCallActive) return;
    recognizedText = "";
    if (!recognition) recognition = createRecognition();
    if (!recognition) return;
    recognition.onend = () => {
      if (!isVoiceCallActive) return;
      const text = recognizedText.trim();
      if (text) {
        setChatMessage("user", text);
        handleCommandText(text);
      }
      window.setTimeout(listenForVoiceCallTurn, 250);
    };
    try {
      recognition.start();
    } catch (_) {
      recognition = null;
    }
  }

  async function startVoiceCall() {
    isVoiceCallActive = true;
    emitOrderIntent("call-start", { version: demoVersion });
    const permitted = await ensureMicrophonePermission();
    if (!isVoiceCallActive) return;
    if (!permitted) {
      announce("麦克风权限不可用");
      return;
    }
    setMicrophoneEnabled(true);
    announce("语音通话已连接");
    listenForVoiceCallTurn();
  }

  function stopVoiceCall(markEnded = true) {
    isVoiceCallActive = false;
    try {
      recognition?.stop();
    } catch (_) {
      recognition = null;
    }
    recognition = null;
    setMicrophoneEnabled(false);
    window.speechSynthesis?.cancel();
    if (markEnded) {
      screen.classList.add("is-call-ended");
      callEndLabel.textContent = "通话已结束";
      callEndButton.setAttribute("aria-label", "电话已挂断");
      callEndButton.disabled = true;
    }
  }

  document.querySelector(".back-hotspot").addEventListener("click", () => {
    announce("返回");
    emitOrderIntent("back", {});
  });

  cards.addEventListener("click", (event) => {
    const card = event.target.closest(".dynamic-card");
    if (!card) return;
    const product = currentProducts[Number(card.dataset.index)];
    if (product) selectProduct(product);
  });

  cards.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const card = event.target.closest(".dynamic-card");
    if (!card) return;
    event.preventDefault();
    const product = currentProducts[Number(card.dataset.index)];
    if (product) selectProduct(product);
  });

  choiceStage.addEventListener("click", (event) => {
    const chip = event.target.closest(".spec-chip");
    if (!chip) return;
    const drawer = chip.closest(".choice-drawer");
    if (drawer && !drawer.classList.contains("is-expanded")) return;
    const group = chip.closest(".spec-options");
    group.querySelectorAll(".spec-chip").forEach((item) => item.classList.remove("is-active"));
    chip.classList.add("is-active");
    if (drawer?.classList.contains("required-drawer")) syncRequiredSummary();
    else syncSelectedSpecSummary();
  });

  orderStage.addEventListener("click", (event) => {
    const payMethod = event.target.closest(".pay-method");
    if (payMethod) {
      orderStage.querySelectorAll(".pay-method").forEach((item) => item.classList.remove("is-active"));
      payMethod.classList.add("is-active");
      announce(`已选择${payMethod.dataset.payMethod}`);
      return;
    }
    const trigger = event.target.closest("[data-modal]");
    if (!trigger) return;
    const modal = trigger.dataset.modal;
    if (modal === "spec") openSpecModal();
    if (modal === "address") openAddressModal();
    if (modal === "time") openTimeModal();
  });

  modalLayer.addEventListener("click", (event) => {
    if (event.target.closest(".modal-close") || event.target.classList.contains("modal-backdrop")) {
      closeModal();
      return;
    }

    const chip = event.target.closest(".spec-chip");
    if (chip) {
      const group = chip.closest(".spec-options");
      group.querySelectorAll(".spec-chip").forEach((item) => item.classList.remove("is-active"));
      chip.classList.add("is-active");
      syncModalSpecSummary();
      return;
    }

    if (event.target.closest('[data-modal-confirm="spec"]')) {
      selectedSpecSummary = syncModalSpecSummary();
      closeModal();
      if (selectedProduct) renderOrderStage(selectedProduct);
      return;
    }

    const address = event.target.closest(".address-item");
    if (address) {
      modalLayer.querySelectorAll(".address-item").forEach((item) => item.classList.remove("is-active"));
      address.classList.add("is-active");
      deliveryAddress = `${address.dataset.address}<br />19805185889 黄先生`;
      closeModal();
      if (selectedProduct) renderOrderStage(selectedProduct);
      return;
    }

    const timeSlot = event.target.closest(".time-slot");
    if (timeSlot) {
      deliveryTime = timeSlot.dataset.time;
      closeModal();
      if (selectedProduct) renderOrderStage(selectedProduct);
    }
  });

  document.querySelectorAll(".dish-hotspot").forEach((button) => {
    button.addEventListener("click", (event) => {
      const index = [...document.querySelectorAll(".dish-hotspot")].indexOf(event.currentTarget);
      const product = currentProducts[index] || beefProducts[index];
      if (product) selectProduct(product);
    });
  });

  document.querySelectorAll(".quick").forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.dataset.action;
      if (action === "select-product") {
        const product = currentProducts[Number(button.dataset.index)];
        if (product) selectProduct(product, { fromDial: true });
        return;
      }
      const dialLabel = button.querySelector(".dial-name")?.textContent.trim();
      if (dialLabel) setChatMessage("user", dialLabel);
      if (action === "cancel-selection") {
        cancelSelection();
        return;
      }
      if (action === "confirm-spec") {
        confirmSpecSelection();
        return;
      }
      if (action === "back-to-spec-choice") {
        showSpecDrawer();
        return;
      }
      if (action === "confirm-selection") {
        confirmSelection();
        return;
      }
      if (action === "back-to-spec") {
        backToSpec();
        return;
      }
      if (action === "submit-order") {
        submitOrder();
        return;
      }
      if (action === "cancel-pay") {
        renderPaymentTimeout("订单已取消。");
        return;
      }
      if (action === "back-from-canceled") {
        confirmSelection();
        return;
      }
      if (action === "confirm-pay") {
        showPayAnimation();
      }
    });
  });

  async function startVoice(event) {
    if (demoVersion === "voice") return;
    if (voiceButton.classList.contains("is-listening")) return;
    voiceButton.setPointerCapture(event.pointerId);
    activeVoicePointerId = event.pointerId;
    voicePressStartY = event.clientY;
    isVoiceCanceling = false;
    voiceButton.classList.add("is-listening");
    voiceButton.classList.remove("is-canceling");
    recognizedText = "";
    voiceResultStartIndex = recognitionResultCount;
    voiceChatSnapshot = { ...chatState };
    startNewConversation();
    setChatMessage("user", "正在聆听…");
    const permitted = await ensureMicrophonePermission();
    if (!voiceButton.classList.contains("is-listening")) return;
    if (!permitted) {
      voiceButton.classList.remove("is-listening", "is-canceling");
      activeVoicePointerId = null;
      if (voiceChatSnapshot) {
        chatState.aiMessage = voiceChatSnapshot.aiMessage;
        chatState.userMessage = voiceChatSnapshot.userMessage;
        renderChatState();
      }
      voiceChatSnapshot = null;
      announce("麦克风权限不可用");
      return;
    }
    setMicrophoneEnabled(true);
    if (!recognition) {
      recognition = createRecognition(true);
      if (recognition) recognition.onend = keepPressRecognitionAlive;
    }
    if (!isPressRecognitionSessionActive) {
      isPressRecognitionSessionActive = true;
      try {
        recognition?.start();
      } catch (_) {
        isPressRecognitionSessionActive = false;
        recognition = null;
      }
    }
    announce("正在聆听");
    emitOrderIntent("voice-start", {});
  }

  function moveVoice(event) {
    if (!voiceButton.classList.contains("is-listening")) return;
    if (activeVoicePointerId !== null && event.pointerId !== activeVoicePointerId) return;
    isVoiceCanceling = voicePressStartY - event.clientY > 18;
    voiceButton.classList.toggle("is-canceling", isVoiceCanceling);
    announce(isVoiceCanceling ? "松手取消" : "正在聆听，上滑取消");
  }

  function endVoice(event, forceCancel = false) {
    if (!voiceButton.classList.contains("is-listening")) return;
    const shouldCancel = forceCancel || isVoiceCanceling;
    voiceButton.classList.remove("is-listening", "is-canceling");
    if (activeVoicePointerId !== null && voiceButton.hasPointerCapture(activeVoicePointerId)) {
      voiceButton.releasePointerCapture(activeVoicePointerId);
    }
    activeVoicePointerId = null;
    isVoiceCanceling = false;
    setMicrophoneEnabled(false);
    if (shouldCancel) {
      recognizedText = "";
      if (voiceChatSnapshot) {
        chatState.aiMessage = voiceChatSnapshot.aiMessage;
        chatState.userMessage = voiceChatSnapshot.userMessage;
        renderChatState();
      }
      voiceChatSnapshot = null;
      announce("已取消语音输入");
      emitOrderIntent("voice-cancel", {});
      return;
    }
    const fallbackText = stage === "recommend" ? "我想喝奶茶" : "确认";
    const text = recognizedText.trim() || fallbackText;
    setChatMessage("user", text);
    handleCommandText(text);
    voiceChatSnapshot = null;
    announce("语音已发送");
    emitOrderIntent("voice-end", { text });
  }

  voiceButton.addEventListener("pointerdown", startVoice);
  voiceButton.addEventListener("pointermove", moveVoice);
  voiceButton.addEventListener("pointerup", endVoice);
  voiceButton.addEventListener("pointercancel", (event) => endVoice(event, true));

  milkTeaDemo.addEventListener("click", () => {
    handleUserText("我想喝奶茶");
  });

  versionButtons.forEach((button) => {
    button.addEventListener("click", () => {
      applyDemoVersion(button.dataset.version);
    });
  });

  callEndButton.addEventListener("click", () => {
    if (voiceButton.classList.contains("is-listening")) endVoice();
    stopVoiceCall(true);
    announce("挂断电话");
    emitOrderIntent("call-end", { version: demoVersion });
  });

  window.addEventListener("resize", () => {
    alignModalToScreen();
    syncChatLayout();
  });
  window.addEventListener("scroll", alignModalToScreen, { passive: true });
  window.addEventListener("pagehide", () => {
    isPressRecognitionSessionActive = false;
    try {
      recognition?.abort();
    } catch (_) {
      recognition = null;
    }
    microphoneStream?.getTracks().forEach((track) => track.stop());
  });
  renderCards(beefProducts);
  applyDemoVersion("press");
  streamInto(assistantStream, welcomeText, { speed: 55, speak: true });
  new ResizeObserver(syncChatLayout).observe(chatWindow);
  const params = new URLSearchParams(window.location.search);
  if (params.get("autorun") === "1" && params.get("demo") === "milk") {
    window.setTimeout(() => {
      startNewConversation();
      renderCards(milkTeaProducts);
      streamInto(assistantStream, "好的，为您推荐三款奶茶。", { speed: 50, speak: true });
      const selectIndex = Number(params.get("select")) - 1;
      if (selectIndex >= 0) {
        window.setTimeout(() => {
          const product = currentProducts[selectIndex];
          if (product) selectProduct(product);
          if (params.get("confirm") === "1") {
            window.setTimeout(() => {
              confirmSpecSelection();
              if (params.get("required") === "1") window.setTimeout(confirmSelection, 900);
              if (params.get("pay") === "1") {
                window.setTimeout(() => {
                  goPay();
                  if (params.get("paid") === "1") window.setTimeout(showPayAnimation, 900);
                }, 900);
              }
              const modal = params.get("modal");
              if (modal === "spec") window.setTimeout(openSpecModal, 900);
              if (modal === "address") window.setTimeout(openAddressModal, 900);
              if (modal === "time") window.setTimeout(openTimeModal, 900);
            }, 900);
          }
        }, 900);
      }
    }, 500);
  }
})();
