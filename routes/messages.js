var express = require("express");
var router = express.Router();
var mongoose = require("mongoose");
var messageModel = require("../schemas/messages");
var { CheckLogin } = require("../utils/authHandler");

router.get("/:userId", CheckLogin, async function (req, res, next) {
  try {
    let currentUserId = req.user._id;
    let otherUserId = req.params.userId;
    let messages = await messageModel
      .find({
        $or: [
          { from: currentUserId, to: otherUserId },
          { from: otherUserId, to: currentUserId }
        ]
      })
      .sort({ createdAt: 1 });
    res.send(messages);
  } catch (err) {
    res.status(400).send({ message: err.message });
  }
});

router.post("/", CheckLogin, async function (req, res, next) {
  try {
    let to = req.body.to;
    let messageContent = req.body.messageContent;

    if (!to || !messageContent || !messageContent.type || !messageContent.text) {
      return res.status(400).send({ message: "invalid message content" });
    }

    if (!["file", "text"].includes(messageContent.type)) {
      return res.status(400).send({ message: "invalid message type" });
    }

    let newMessage = new messageModel({
      from: req.user._id,
      to: to,
      messageContent: {
        type: messageContent.type,
        text: messageContent.text
      }
    });

    await newMessage.save();
    res.send(newMessage);
  } catch (err) {
    res.status(400).send({ message: err.message });
  }
});

router.get("/", CheckLogin, async function (req, res, next) {
  try {
    let currentUserId = req.user._id;
    let currentUserObjectId = new mongoose.Types.ObjectId(currentUserId);

    let lastMessages = await messageModel.aggregate([
      {
        $match: {
          $or: [{ from: currentUserObjectId }, { to: currentUserObjectId }]
        }
      },
      {
        $addFields: {
          otherUser: {
            $cond: [
              { $eq: ["$from", currentUserObjectId] },
              "$to",
              "$from"
            ]
          }
        }
      },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: "$otherUser",
          lastMessage: { $first: "$$ROOT" }
        }
      },
      { $replaceRoot: { newRoot: "$lastMessage" } },
      { $sort: { createdAt: -1 } }
    ]);

    res.send(lastMessages);
  } catch (err) {
    res.status(400).send({ message: err.message });
  }
});

module.exports = router;
