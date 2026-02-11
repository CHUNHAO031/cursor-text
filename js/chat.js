/**
 * 聊天区：消息渲染、时间分组、输入发送、滚动到底
 */

(function (global) {
  var messagesEl = document.getElementById('messages');
  var messagesWrap = document.querySelector('.messages-wrap');
  var inputText = document.getElementById('inputText');
  var btnSend = document.getElementById('btnSend');

  function formatMessageTime(ts) {
    var d = new Date(ts);
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    var yesterday = today - 24 * 60 * 60 * 1000;
    var t = d.getTime();
    if (t >= today) {
      return '今天 ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    }
    if (t >= yesterday) {
      return '昨天 ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    }
    return (
      (d.getMonth() + 1) +
      '月' +
      d.getDate() +
      '日 ' +
      ('0' + d.getHours()).slice(-2) +
      ':' +
      ('0' + d.getMinutes()).slice(-2)
    );
  }

  function getTimeGroupKey(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
  }

  function escapeHtml(s) {
    if (s == null) return '';
    var div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  function renderMessages(conv) {
    if (!messagesEl) return;
    var messages = conv && conv.messages ? conv.messages : [];
    var themLetter = (conv && conv.avatarLetter) || '?';
    messagesEl.innerHTML = '';

    var lastGroup = null;
    messages.forEach(function (msg) {
      var groupKey = getTimeGroupKey(msg.time);
      if (groupKey !== lastGroup) {
        lastGroup = groupKey;
        var div = document.createElement('div');
        div.className = 'time-divider';
        div.textContent = formatMessageTime(msg.time);
        messagesEl.appendChild(div);
      }

      var row = document.createElement('div');
      row.className = 'bubble-row ' + (msg.fromMe ? 'me' : 'them');

      var avatarLetter = msg.fromMe ? '我' : themLetter;
      var bubbleContent = msg.image
        ? '<img class="bubble-img" src="' + escapeHtml(msg.text) + '" alt="图片">'
        : escapeHtml(msg.text);

      row.innerHTML =
        '<span class="avatar">' +
        escapeHtml(avatarLetter) +
        '</span>' +
        '<div class="bubble ' +
        (msg.fromMe ? 'me' : 'them') +
        '">' +
        bubbleContent +
        '</div>';
      messagesEl.appendChild(row);
    });

    scrollToBottom();
  }

  function scrollToBottom() {
    if (messagesWrap) {
      requestAnimationFrame(function () {
        messagesWrap.scrollTop = messagesWrap.scrollHeight;
      });
    }
  }

  function sendMessage() {
    var id = global.MessagingApp && global.MessagingApp.getCurrentConversationId();
    if (!id) return;
    var text = (inputText && inputText.value && inputText.value.trim()) || '';
    if (!text) return;

    var msg = global.MessagingData.appendMessage(id, text);
    if (!msg) return;

    inputText.value = '';
    var conv = global.MessagingData.getConversationById(id);
    if (conv) renderMessages(conv);
    if (global.MessagingApp) global.MessagingApp.renderConversationList();
    scrollToBottom();
  }

  btnSend.addEventListener('click', sendMessage);
  inputText.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  global.MessagingChat = {
    renderMessages: renderMessages,
    scrollToBottom: scrollToBottom,
  };
})(typeof window !== 'undefined' ? window : this);
