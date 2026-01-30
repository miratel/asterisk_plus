const ami = require('asterisk-manager');
const logger = require('../utils/logger');
const odooService = require('./odoosevice');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
class AMIService {
    constructor() {
        this.manager = null;
        this.eventQueue = [];
        this.isProcessingQueue = false;
    }

    initialize() {

        this.manager = ami(
            process.env.AMI_PORT,
            process.env.AMI_HOST,
            process.env.AMI_USER,
            process.env.AMI_PASSWD,
            true
        );

        this.manager.on('connect', () => {
            logger.info(`✅ Connected to AMI on: ${process.env.AMI_HOST} Port: [${process.env.AMI_PORT}]`);
            this.manager.action({ Action: 'SIPpeers' });
            this.manager.action({ Action: 'QueueStatus' });
        });

        this.manager.on('error', (err) => {
            logger.error(`❌ AMI Error: ${err}`);
        });

        // Setup event handlers
        this.setupEventHandlers();
        this.manager.keepConnected();
    }

    setupEventHandlers() {
        const eventHandlers = {
            // 'peerstatus': this.handlePeerStatus.bind(this),
            // 'extensionstatus': this.handleExtensionStatus.bind(this),
            'newchannel': this.handleNewChannel.bind(this),
            'newstate': this.handleNewState.bind(this),
            'hangup': this.handleHangup.bind(this),
            'varset': this.handleMixMonitor.bind(this),
            // Add other event handlers as needed
        };

        Object.entries(eventHandlers).forEach(([event, handler]) => {
            this.manager.on(event, handler);
        });
    }
    async handleMixMonitor(evt) {
        if (evt.value.includes("/var/spool/")) {
            try {
                // console.log(evt)
                // console.log(evt.value.split('monitor/')[1])
                const file = evt.value.split('monitor/')[1]
                // logger.info(`FileName: ${path.basename(file)} Path:[${file}]`);
                evt.variable = 'MIXMONITOR_FILENAME'
                evt.value = file
                console.log(evt)
                // await odooService.sendEvent('asterisk_plus.channel', 'update_recording_filename', evt);

            } catch (error) {
                logger.error('Failed to process MIXMONITOR_FILENAME event:', error);
            }
        }
    }
    async handlePeerStatus(evt) {
        try {
            const eventId = uuidv4();
            logger.info(`[${eventId}] PeerStatus: ${evt.peer} [${evt.peerstatus}] => Address: ${evt.address}`);
            await odooService.sendEvent('asterisk_plus.user', 'update_status', evt);
            logger.debug(`[${eventId}] PeerStatus event processed successfully`);
        } catch (error) {
            logger.error('Failed to process PeerStatus event:', error);
        }
    }

    async handleExtensionStatus(evt) {
        try {
            const eventId = uuidv4();
            logger.debug(`[${eventId}] Processing ExtensionStatus event`);

            await odooService.sendEvent('asterisk_plus.user', 'on_extension_status', evt);
            logger.debug(`[${eventId}] ExtensionStatus event processed successfully`);
        } catch (error) {
            logger.error('Failed to process ExtensionStatus event:', error);
        }
    }

    async handleNewChannel(evt) {
        try {
            const eventId = uuidv4();
            logger.info(`[${eventId}] New Call From ${evt.calleridnum} Start At ${new Date().toISOString()}`);

            await odooService.sendEvent('asterisk_plus.channel', 'on_ami_new_channel', evt);
            // logger.info(`[${eventId}] NewChannel event processed successfully, result: ${JSON.stringify(result)}`);
        } catch (error) {
            logger.error('Failed to process NewChannel event:', error);
        }
    }

    async handleNewState(evt) {
        try {
            const eventId = uuidv4();
            logger.debug(`[${eventId}] Processing NewState event`);
            console.log(evt)

            // await odooService.sendEvent('asterisk_plus.channel', 'on_ami_update_channel_state', evt);

            logger.debug(`[${eventId}] NewState event processed successfully`);
        } catch (error) {
            logger.error('Failed to process NewState event:', error);
        }
    }

    async handleHangup(evt) {
        try {
            const eventId = uuidv4();
            logger.info(`[${eventId}] Call ${evt.uniqueid} ended at ${new Date().toISOString()}`);

            // await odooService.sendEvent('asterisk_plus.channel', 'on_ami_hangup', evt);
            logger.debug(`[${eventId}] Hangup event processed successfully`);
        } catch (error) {
            logger.error('Failed to process Hangup event:', error);
        }
    }
}

module.exports = new AMIService();


// const ami = require('asterisk-manager');
// const logger = require('../utils/logger');
// const odooService = require('./odoosevice');
// const { v4: uuidv4 } = require('uuid');

// class AMIService {
//     constructor() {
//         this.manager = null;
//         this.eventBuffer = new Map();
//         this.bufferInterval = 1000;
//         this.initBufferFlusher();
//     }

//     initialize() {
//         this.manager = ami(
//             process.env.AMI_PORT,
//             process.env.AMI_HOST,
//             process.env.AMI_USER,
//             process.env.AMI_PASSWD,
//             true
//         );

//         this.manager.on('connect', () => {
//             logger.info(`✅ Connected to AMI on: ${process.env.AMI_HOST} Port: [${process.env.AMI_PORT}]`);
//             this.manager.action({ Action: 'SIPpeers' });
//             this.manager.action({ Action: 'QueueStatus' });
//         });

//         this.manager.on('error', (err) => {
//             logger.error(`❌ AMI Error: ${err}`);
//         });

//         this.setupEventHandlers();
//         this.manager.keepConnected();
//     }

//     initBufferFlusher() {
//         setInterval(() => {
//             this.eventBuffer.forEach((events, key) => {
//                 if (events.length > 0) {
//                     const [model, method] = key.split(':');
//                     this.sendBufferedEvents(model, method, events);
//                     this.eventBuffer.set(key, []);
//                 }
//             });
//         }, this.bufferInterval);
//     }

//     async sendBufferedEvents(model, method, events) {
//         try {
//             if (events.length === 1) {
//                 await odooService.sendEvent(model, method, events[0]);
//             } else {
//                 await Promise.all(
//                     events.map(event =>
//                         odooService.sendEvent(model, method, event)
//                     )
//                 );
//             }
//         } catch (error) {
//             logger.error(`Failed to send buffered ${model}.${method} events:`, error);
//         }
//     }

//     bufferEvent(model, method, eventData) {
//         const key = `${model}:${method}`;
//         if (!this.eventBuffer.has(key)) {
//             this.eventBuffer.set(key, []);
//         }
//         this.eventBuffer.get(key).push(eventData);
//     }

//     setupEventHandlers() {
//         const eventHandlers = {
//             'peerstatus': this.handlePeerStatus.bind(this),
//             'extensionstatus': this.handleExtensionStatus.bind(this),
//             'newchannel': this.handleNewChannel.bind(this),
//             'newstate': this.handleNewState.bind(this),
//             'hangup': this.handleHangup.bind(this),
//         };

//         Object.entries(eventHandlers).forEach(([event, handler]) => {
//             this.manager.on(event, handler);
//         });
//     }

//     async handlePeerStatus(evt) {
//         try {
//             const eventId = uuidv4();
//             logger.info(`[${eventId}] PeerStatus: ${evt.peer} [${evt.peerstatus}] => Address: ${evt.address}`);

//             const processedEvent = Object.fromEntries(
//                 Object.entries(evt).map(([k, v]) => [k.toLowerCase(), v])
//             );

//             this.bufferEvent('asterisk_plus.user', 'update_status', processedEvent);
//         } catch (error) {
//             logger.error('Failed to process PeerStatus event:', error);
//         }
//     }

//     async handleExtensionStatus(evt) {
//         try {

//             const eventId = uuidv4();
//             logger.debug(`[${eventId}] Processing ExtensionStatus event`);

//             const processedEvent = Object.fromEntries(
//                 Object.entries(evt).map(([k, v]) => [k.toLowerCase(), v])
//             );
//             this.bufferEvent('asterisk_plus.user', 'on_extension_status', processedEvent);
//         } catch (error) {
//             logger.error('Failed to process ExtensionStatus event:', error);
//         }
//     }

//     async handleNewChannel(evt) {
//         try {
//             const eventId = uuidv4();
//             logger.info(`[${eventId}] New Call From ${evt.calleridnum} Start At ${new Date().toISOString()}`);

//             const processedEvent = Object.fromEntries(
//                 Object.entries(evt).map(([k, v]) => [k.toLowerCase(), v])
//             );

//             // Important events are sent immediately
//             await odooService.sendEvent('asterisk_plus.channel', 'on_ami_new_channel', processedEvent);
//         } catch (error) {
//             logger.error('Failed to process NewChannel event:', error);
//         }
//     }

//     async handleNewState(evt) {
//         try {
//             const eventId = uuidv4();
//             logger.debug(`[${eventId}] Processing NewState event`);

//             const processedEvent = Object.fromEntries(
//                 Object.entries(evt).map(([k, v]) => [k.toLowerCase(), v])
//             );

//             this.bufferEvent('asterisk_plus.channel', 'on_ami_update_channel_state', processedEvent);
//         } catch (error) {
//             logger.error('Failed to process NewState event:', error);
//         }
//     }

//     async handleHangup(evt) {
//         try {
//             const eventId = uuidv4();
//             logger.info(`[${eventId}] Call ${evt.uniqueid} ended at ${new Date().toISOString()}`);

//             const processedEvent = Object.fromEntries(
//                 Object.entries(evt).map(([k, v]) => [k.toLowerCase(), v])
//             );

//             await odooService.sendEvent('asterisk_plus.channel', 'on_ami_hangup', processedEvent);
//         } catch (error) {
//             logger.error('Failed to process Hangup event:', error);
//         }
//     }
// }

// module.exports = new AMIService();

