/**
 * 应用状态与会话切换
 */

(function (global) {
  var currentConversationId = null;

  var conversationListEl = document.getElementById('conversationList');
  var chatPlaceholder = document.getElementById('chatPlaceholder');
  var chatView = document.getElementById('chatView');
  var chatHeaderName = document.getElementById('chatHeaderName');
  var btnBack = document.getElementById('btnBack');
  var appEl = document.querySelector('.app');

  function formatListTime(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    var yesterday = today - 24 * 60 * 60 * 1000;
    var t = d.getTime();
    if (t >= today) {
      return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    }
    if (t >= yesterday) return '昨天';
    if (now.getTime() - t < 7 * 24 * 60 * 60 * 1000) {
      var week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
      return week[d.getDay()];
    }
    return (d.getMonth() + 1) + '/' + d.getDate();
  }

  function renderConversationList() {
    var list = global.MessagingData.getConversationList();
    conversationListEl.innerHTML = '';
    list.forEach(function (item) {
      var active = item.id === currentConversationId ? ' active' : '';
      var unreadClass = item.unread > 0 ? '' : ' hidden';
      var unreadText = item.unread > 99 ? '99+' : String(item.unread);
      var row = document.createElement('div');
      row.className = 'conversation-item' + active;
      row.dataset.id = item.id;
      row.innerHTML =
        '<span class="avatar">' +
        escapeHtml(item.avatarLetter) +
        '</span>' +
        '<div class="body">' +
        '<div class="row">' +
        '<span class="name">' +
        escapeHtml(item.name) +
        '</span>' +
        '<span class="time">' +
        formatListTime(item.lastTime) +
        '</span>' +
        '</div>' +
        '<div class="preview">' +
        escapeHtml(item.lastPreview) +
        '</div>' +
        '</div>' +
        '<span class="unread' +
        unreadClass +
        '">' +
        unreadText +
        '</span>';
      conversationListEl.appendChild(row);
    });
  }

  function escapeHtml(s) {
    if (s == null) return '';
    var div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  function showConversation(id) {
    currentConversationId = id;
    global.MessagingData.clearUnread(id);
    var conv = global.MessagingData.getConversationById(id);
    if (!conv) return;

    chatPlaceholder.classList.add('hidden');
    chatView.classList.remove('hidden');
    chatHeaderName.textContent = conv.name;

    if (global.MessagingChat) {
      global.MessagingChat.renderMessages(conv);
    }
    renderConversationList();

    if (appEl) appEl.classList.add('show-chat');
    var input = document.getElementById('inputText');
    if (input) input.focus();
  }

  function hideConversation() {
    currentConversationId = null;
    chatView.classList.add('hidden');
    chatPlaceholder.classList.remove('hidden');
    chatPlaceholder.classList.remove('hidden');
    if (appEl) appEl.classList.remove('show-chat');
    renderConversationList();
  }

  function getCurrentConversationId() {
    return currentConversationId;
  }

  conversationListEl.addEventListener('click', function (e) {
    var item = e.target.closest('.conversation-item');
    if (!item) return;
    var id = item.dataset.id;
    if (id) showConversation(id);
  });

  btnBack.addEventListener('click', function () {
    hideConversation();
  });

  // 暴露给 chat.js：发送后刷新列表
  global.MessagingApp = {
    getCurrentConversationId: getCurrentConversationId,
    showConversation: showConversation,
    renderConversationList: renderConversationList,
  };

  // 初始化：只渲染会话列表
  renderConversationList();
})(typeof window !== 'undefined' ? window : this);
