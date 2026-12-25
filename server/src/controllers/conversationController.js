import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Item from '../models/Item.js';
import BorrowRequest from '../models/BorrowRequest.js';
import Report from '../models/Report.js';
import Notification from '../models/Notification.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { notify } from '../utils/notify.js';
import { isBlockedBetween, sortParticipants } from '../utils/blocks.js';
import { checkMessageContent } from '../utils/moderation.js';
import { contactForRequest } from '../utils/contactPrivacy.js';

const CLOSED_REQUEST_STATUSES = ['completed', 'cancelled', 'rejected'];
const PARTICIPANT_FIELDS = 'name avatar college department ratingAvg ratingCount isSuspended';

const isParticipant = (conv, userId) =>
  (conv.participants || []).some((p) => String(p._id || p) === String(userId));

function otherParticipant(conv, userId) {
  return (conv.participants || []).find((p) => String(p._id || p) !== String(userId)) || null;
}

/**
 * Finds or creates a conversation for (item, userA, userB). Optionally attaches a requestId.
 */
export async function findOrCreateConversation({ itemId, userA, userB, requestId = null }) {
  const participants = sortParticipants(userA, userB);
  let conv = await Conversation.findOne({ item: itemId, participants: { $all: participants } });
  if (!conv) {
    conv = await Conversation.create({
      item: itemId,
      participants,
      request: requestId || null,
      lastMessageAt: new Date(),
    });
  } else if (requestId && !conv.request) {
    conv.request = requestId;
    await conv.save();
  }
  return conv;
}

/**
 * Appends a system line to the conversation linked to a request (never throws).
 */
export async function postSystemMessage({ itemId, userA, userB, requestId, text }) {
  try {
    const conv = await findOrCreateConversation({ itemId, userA, userB, requestId });
    const msg = await Message.create({ conversation: conv._id, sender: null, text, kind: 'system' });
    conv.lastMessageText = text;
    conv.lastMessageSender = null;
    conv.lastMessageAt = msg.createdAt || new Date();
    await conv.save();
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') console.error('System message failed:', err.message);
  }
}

/**
 * Groups unread message notifications so 10 messages in a row create only 1 unread notification.
 */
async function notifyMessageGrouped(recipientId, senderName, itemTitle, conversationId) {
  try {
    const link = `/messages?c=${conversationId}`;
    const existing = await Notification.findOne({
      user: recipientId,
      type: 'message_received',
      link,
      read: false,
    });
    if (existing) {
      existing.message = `New messages from ${senderName} about "${itemTitle}"`;
      existing.createdAt = new Date();
      await existing.save();
    } else {
      await notify(recipientId, 'message_received', `${senderName} sent you a message about "${itemTitle}"`, link);
    }
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') console.error('Message notification failed:', err.message);
  }
}

/**
 * Determines whether a conversation is read-only because its linked request closed.
 */
function isReadOnly(request) {
  return Boolean(request && CLOSED_REQUEST_STATUSES.includes(request.status));
}

export const listConversations = asyncHandler(async (req, res) => {
  const uid = String(req.user._id);
  const convs = await Conversation.find({ participants: req.user._id })
    .sort({ lastMessageAt: -1 })
    .limit(50)
    .populate('participants', PARTICIPANT_FIELDS)
    .populate('item', 'title images category status owner pricePerDay location')
    .populate('request', 'status startDate endDate meetup');

  const results = await Promise.all(
    convs.map(async (c) => {
      const unreadCount = await Message.countDocuments({
        conversation: c._id,
        kind: 'user',
        sender: { $ne: req.user._id },
        readAt: null,
      });
      const o = c.toJSON ? c.toJSON() : c;
      const other = otherParticipant(o, uid);
      return {
        ...o,
        otherUser: other,
        unreadCount,
        readOnly: isReadOnly(o.request),
      };
    })
  );

  res.json({ success: true, data: { conversations: results } });
});

export const unreadMessagesCount = asyncHandler(async (req, res) => {
  const convs = await Conversation.find({ participants: req.user._id }).select('_id');
  if (!convs.length) return res.json({ success: true, data: { count: 0 } });
  const count = await Message.countDocuments({
    conversation: { $in: convs.map((c) => c._id) },
    kind: 'user',
    sender: { $ne: req.user._id },
    readAt: null,
  });
  res.json({ success: true, data: { count } });
});

export const startConversation = asyncHandler(async (req, res) => {
  const { itemId, requestId } = req.body;
  const item = await Item.findOne({ _id: itemId, status: 'active' });
  if (!item) throw new ApiError(404, 'Item not found');

  let targetUserId = item.owner;
  if (requestId) {
    const request = await BorrowRequest.findById(requestId);
    if (!request) throw new ApiError(404, 'Request not found');
    const uid = String(req.user._id);
    if (String(request.owner) !== uid && String(request.borrower) !== uid) {
      throw new ApiError(403, 'You are not part of this request');
    }
    targetUserId = String(request.owner) === uid ? request.borrower : request.owner;
  }

  if (String(targetUserId) === String(req.user._id)) {
    throw new ApiError(400, 'You cannot message yourself');
  }
  if (await isBlockedBetween(req.user._id, targetUserId)) {
    throw new ApiError(403, 'Messaging is blocked between you and this user');
  }

  const conv = await findOrCreateConversation({
    itemId: item._id,
    userA: req.user._id,
    userB: targetUserId,
    requestId: requestId || null,
  });
  await conv.populate('participants', PARTICIPANT_FIELDS);
  await conv.populate('item', 'title images category status owner pricePerDay location');
  await conv.populate('request', 'status startDate endDate meetup');
  const o = conv.toJSON ? conv.toJSON() : conv;
  res.status(200).json({
    success: true,
    data: { conversation: { ...o, otherUser: otherParticipant(o, String(req.user._id)), readOnly: isReadOnly(o.request) } },
  });
});

export const getMessages = asyncHandler(async (req, res) => {
  const conv = await Conversation.findById(req.params.id)
    .populate('participants', `${PARTICIPANT_FIELDS} phoneShare +phone`)
    .populate('item', 'title images category status owner pricePerDay location')
    .populate('request', 'status startDate endDate meetup owner borrower pricePerDay');
  if (!conv) throw new ApiError(404, 'Conversation not found');
  if (!isParticipant(conv, req.user._id)) {
    throw new ApiError(403, 'You do not have access to this conversation');
  }

  const filter = { conversation: conv._id };
  if (req.query.after) {
    const afterDate = new Date(req.query.after);
    if (!Number.isNaN(afterDate.getTime())) {
      filter.createdAt = { $gt: afterDate };
    }
  }

  const messages = await Message.find(filter).sort({ createdAt: 1 }).limit(200);
  const o = conv.toJSON ? conv.toJSON() : conv;
  const rawOther = otherParticipant(o, String(req.user._id));
  const reqStatus = o.request?.status || null;
  const contact = contactForRequest(rawOther, reqStatus);

  // Strip phone from participants & otherUser explicitly so it never leaks outside `contact`.
  const stripPhone = (u) => {
    if (!u) return u;
    const { phone, ...rest } = u;
    return rest;
  };
  const safeConv = {
    ...o,
    participants: (o.participants || []).map(stripPhone),
    otherUser: stripPhone(rawOther),
    otherContact: contact,
    readOnly: isReadOnly(o.request),
  };

  res.json({ success: true, data: { conversation: safeConv, messages } });
});

export const sendMessage = asyncHandler(async (req, res) => {
  if (req.user.isSuspended) throw new ApiError(403, 'Your account has been suspended');
  const conv = await Conversation.findById(req.params.id).populate('item', 'title').populate('request', 'status');
  if (!conv) throw new ApiError(404, 'Conversation not found');
  if (!isParticipant(conv, req.user._id)) {
    throw new ApiError(403, 'You do not have access to this conversation');
  }

  if (isReadOnly(conv.request)) {
    throw new ApiError(409, 'This conversation is read-only because the request is closed');
  }

  const otherId = otherParticipant(conv, String(req.user._id));
  if (!otherId) throw new ApiError(400, 'Invalid conversation');
  if (await isBlockedBetween(req.user._id, otherId._id || otherId)) {
    throw new ApiError(403, 'You cannot send messages because one of you has blocked the other');
  }

  const check = checkMessageContent(req.body.text);
  if (!check.ok) throw new ApiError(400, check.reason, { text: check.reason });

  const text = String(req.body.text).trim();
  const msg = await Message.create({
    conversation: conv._id,
    sender: req.user._id,
    text,
    kind: 'user',
  });

  conv.lastMessageText = text;
  conv.lastMessageSender = req.user._id;
  conv.lastMessageAt = msg.createdAt || new Date();
  await conv.save();

  await notifyMessageGrouped(otherId._id || otherId, req.user.name, conv.item?.title || 'an item', conv._id);
  res.status(201).json({ success: true, data: { message: msg } });
});

export const markConversationRead = asyncHandler(async (req, res) => {
  const conv = await Conversation.findById(req.params.id);
  if (!conv) throw new ApiError(404, 'Conversation not found');
  if (!isParticipant(conv, req.user._id)) {
    throw new ApiError(403, 'You do not have access to this conversation');
  }

  await Message.updateMany(
    { conversation: conv._id, kind: 'user', sender: { $ne: req.user._id }, readAt: null },
    { readAt: new Date() }
  );
  res.json({ success: true, data: { ok: true } });
});

export const reportConversation = asyncHandler(async (req, res) => {
  const conv = await Conversation.findById(req.params.id).populate('participants', 'name');
  if (!conv) throw new ApiError(404, 'Conversation not found');
  if (!isParticipant(conv, req.user._id)) {
    throw new ApiError(403, 'You do not have access to this conversation');
  }

  const nameMap = Object.fromEntries((conv.participants || []).map((p) => [String(p._id), p.name]));
  const recent = await Message.find({ conversation: conv._id }).sort({ createdAt: -1 }).limit(20);
  const evidence = recent.reverse().map((m) => ({
    senderId: m.sender || null,
    senderName: m.sender ? (nameMap[String(m.sender)] || 'User') : 'System',
    text: m.text,
    kind: m.kind,
    createdAt: m.createdAt,
  }));

  try {
    const report = await Report.create({
      reporter: req.user._id,
      targetType: 'conversation',
      conversation: conv._id,
      item: conv.item || null,
      reason: req.body.reason,
      details: req.body.details || '',
      evidence,
    });
    res.status(201).json({ success: true, data: { report } });
  } catch (err) {
    if (err.code === 11000) throw new ApiError(409, 'You have already reported this conversation');
    throw err;
  }
});
