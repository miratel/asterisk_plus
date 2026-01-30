/** @odoo-module **/
import { useService } from "@web/core/utils/hooks"
import { registry } from "@web/core/registry"
import { KpiCard } from "@asterisk_plus/components/kpi_card/kpi_card"
import { ChartRenderer } from "@asterisk_plus/components/chart_renderer/chart_renderer"
import { loadJS } from "@web/core/assets"
const { Component, onWillStart, onMounted, onWillUnmount, useState, EventBus, } = owl;
//import { moment } from 'moment';

const PERIODS = {
    TODAY: 0,
    YESTERDAY: 1,
    LAST_7_DAYS: 7,
    LAST_30_DAYS: 30,
    LAST_90_DAYS: 90,
    LAST_365_DAYS: 365
};

const FILTER_OPTIONS = {
    ALL_CALLS: '0',
    INCOMING: 'incoming',
    OUTGOING: 'outgoing',
    ANSWERED: 'answered',
    MISSED: 'missed',
    PARTNER: 'partner',
    NO_PARTNER: 'nopartner',
    RECORDING: 'recording',
    INCOMING_ANSWERED: 'incoming_answer',
    INCOMING_MISSED: 'incoming_missed',
    INCOMING_NO_ANSWER: 'incoming_noanswer',
    INCOMING_BUSY: 'incoming_busy',
    INCOMING_FAILED: 'incoming_failed',
    INCOMING_PARTNER: 'incoming_partner',
    INCOMING_NO_PARTNER: 'incoming_nopartner',
    OUTGOING_ANSWER: 'outgoing_answer',
    OUTGOING_MISSED: 'outgoing_missed',
    OUTGOING_NO_ANSWER: 'outgoing_noanswer',
    OUTGOING_BUSY: 'outgoing_busy',
    OUTGOING_FAILED: 'outgoing_failed',
    OUTGOING_PARTNER: 'outgoing_partner',
    OUTGOING_NO_PARTNER: 'outgoing_nopartner',
};


export class AdminCallCenterDashboard extends Component {
    static template = "admin_dashboard"
    static components = { KpiCard, ChartRenderer }
    // PeerCard
    setup() {
        this.socketioService = useService('socketio_service');
        this.orm = useService('orm');
        this.action = useService('action');
        this.rpc = useService('rpc');
        //        this.busService = this.env.services.bus_service
        //		this.channel = 'odoopbx_actions'
        //		this.busService.addChannel(this.channel)
        //		this.busService.addEventListener("notification", (action) => this.onMessage(action))


        this.state = useState({
            // Data states
            SipPeers: [],
            ActiveCall: [],
            QueueParams: [],
            QueueMember: [],
            users: [],
            calls: [],
            userId: [],
            parking: [],
            status: null,

            userDashboards: [],
            // Filter states
            uid: null,
            myExtn: null,
            loginExtn: null,
            isLogin: false,
            myChannel: null,
            exChannel: null,
            isDND: false,
            isCW: false,
            isSpy: false,
            isCFW: false,
            filter_select: FILTER_OPTIONS.ALL_CALLS,
            block_period: PERIODS.TODAY,
            start_date: moment().format("YYYY-MM-DD"),
            end_date: moment().format("YYYY-MM-DD"),

            // KPI states
            myCalls: 0,
            myAnswered: 0,
            myMissed: 0,
            myIncoming: 0,
            myOutgoing: 0,

            // UI states
            isLoading: false,
            isConnected: false,

            currentPage: 1,
            itemsPerPage: 10, // Can be made configurable
            totalCallCount: 0,

            softPhonePath: null, // Will store the path to MicroSIP executable
            AutoAnswer: false,
            isIncomingCall: false,
            isAnswered: false,
            isSend: false,
            ringTime: 0,
        });

        this.eventHandlers = {
            hello: null,
            PeerStatus: null,
            ParkStatus: null,
            activeCall: null,
            queueParams: null,
            queueMember: null,
            updateStatistic: null,
            isAutoAnswer: null,
            odoo_socketio_connect: null,
            odoo_socketio_disconnect: null,
            notification: null,
        };

        onWillStart(async () => {
            await this.initializeDashboard();
            await this.loadUserDashboards();
        });
        onWillUnmount(() => this.cleanupEventListeners());
    }

    //    async onMessage(action) {
    //		for (var i = 0; i < action.detail.length; i++) {
    //			try {
    //				var { type, payload } = action.detail[i]
    //				if (typeof payload === 'string')
    //					payload = JSON.parse(payload)
    //				if (type === 'odoopbx_actions') {
    //					console.log('odoopbx_actions', payload);
    //					//this.dashboard_handle_reload_view(payload);
    //				}
    //				//this.asterisk_plus_handle_notify(payload);
    //				else if (type === 'open_record') {
    //					console.log('open_record', payload)
    //				}
    //				//this.asterisk_plus_handle_open_record(payload)
    //				else if (type === 'reload_view') {
    //					console.log('reload_view', payload)
    //					await this.getActiveCall();
    //					//this.fetch_data()
    //				}
    //				// this.asterisk_plus_handle_reload_view(payload)
    //			} catch (e) {
    //				console.log(e)
    //			}
    //		}
    //	}
    async loadUserDashboards() {
        try {
            this.state.userDashboards = await this.orm.searchRead(
                "asterisk_plus.user_dashboard",
                [],
                ["id", "name", "user_id", "is_active"]
            );
        } catch (error) {
            console.error("Failed to load user dashboards:", error);
        }
    }
    async createUserDashboard(userId) {
        try {
            await this.orm.create(
                "asterisk_plus.user_dashboard",
                {
                    name: `Dashboard for ${userId[1]}`,
                    user_id: userId[0],
                    is_active: true,
                    config: JSON.stringify({/* default config */ })
                }
            );
            await this.loadUserDashboards();
        } catch (error) {
            console.error("Failed to create user dashboard:", error);
        }
    }
    openUserDashboard(dashboardId) {
        this.action.doAction({
            type: 'ir.actions.client',
            tag: 'user_dashboard',
            params: {
                dashboard_id: dashboardId
            }
        });
    }


    async initializeDashboard() {
        try {

            this.state.isLoading = true;
            await this.fetchUserData();
            this.setupSocketListeners();
            await this.loadSoftPhoneConfig();

            // Initialize connection and fetch data in parallel
            //            await Promise.all([
            //                this.fetchInitialData(),
            //                this.fetchKPIData()
            //            ]);
            this.fetchInitialData();

            this.state.isConnected = this.socketioService.getIsConnected();
        } catch (error) {
            console.error("Dashboard initialization failed:", error);
        } finally {
            this.state.isLoading = false;
        }
    }

    async fetchUserData() {
        console.log('fetchUserData')
        const fields = ['exten', 'user', 'phone', 'user_call_count', 'status', 'last_update', 'is_login', 'login_exten',
            'is_dnd', 'is_cw', 'is_cfw', 'cfw_ring_timer', 'cfw_timer', 'cfw_type', 'sip_name', 'cfw_dst', 'is_spy',
            'soft_phone_path', 'auto_answer', 'aa_ring_time'
        ];
        try {
            const [userId, users] = await Promise.all([
                this.orm.call('asterisk_plus.user', 'get_user_id', [[]]),
                this.orm.searchRead("asterisk_plus.user", [], fields)
            ]);
            this.state.userId = userId;
            this.state.uid = userId.id;
            this.state.myExtn = userId.exten;
            this.state.loginExtn = userId.login_exten;
            this.state.isLogin = userId.is_login;
            this.state.isDND = userId.is_dnd;
            this.state.isCW = userId.is_cw;
            this.state.isCFW = userId.is_cfw;
            this.state.isSpy = userId.is_spy;
            this.state.softPhonePath = userId.path;
            this.state.AutoAnswer = userId.auto_answer;
            this.state.ringTime = userId.aa_ring_time;
            this.state.users = users;
            console.log('userId', userId)
            console.log('users', users)

        } catch (error) {
            console.error("Failed to fetch user data:", error);
        }
    }

    async fetchInitialData() {
        console.log('fetchInitialData')
        try {
            await Promise.all([
                this.fetchCallsData(),
                this.fetchKPIData()
            ]);
        } catch (error) {
            console.error("Failed to fetch initial data:", error);
        }
    }

    setupSocketListeners() {
        this.cleanupEventListeners();
        this.safeEmit('getInitData', { 'key': 'value' });
        // Connection state handlers
        this.eventHandlers.odoo_socketio_connect = () => {
            this.state.isConnected = true;
            console.log('Socket.IO connected');
        };

        this.eventHandlers.odoo_socketio_disconnect = () => {
            this.state.isConnected = false;
            console.log('Socket.IO disconnected');
        };

        // Data handlers
        this.eventHandlers.hello = (data) => {
            console.log("My Socket ID is:", data);
            this.safeEmit('event_name', { 'key': 'value' });
        };

        this.eventHandlers.PeerStatus = (data) => {
            console.log(data)
            this.state.SipPeers = data.peers;
            this.state.status = this.state.SipPeers.filter(k => k.ExtenNumber == this.state.myExtn)[0].PeerStatus;
            //            for (let i =0; i < this.state.users.length; i++){
            //                const peer = this.state.SipPeers.find(peer => peer.name === this.state.users[i].exten);
            //                peer.sip_name = this.state.users[i].user[1];
            //                const fields = ['aa_ring_time','is_login','login_exten','is_dnd','is_cw','is_cfw','cfw_ring_timer','cfw_timer',
            //                                'cfw_type','cfw_dst','is_spy','soft_phone_path','auto_answer','aa_ring_time','user_call_count',];
            //                fields.forEach((field) => {
            //                    peer[field] = this.state.users[i][field];
            //                });
            //            }


            //            peer.sip_name = this.state.users[0].user[1]
            if (this.state.status == 'Idle') {
                this.state.myChannel = null;
                //                this.state.isAnswered = false;
            } else {
                //            if (this.state.status == 'INUSE'){
                //                this.state.isAnswered = true;
            }
            console.log('SipPeers', this.state.SipPeers)
        };
        this.eventHandlers.ParkStatus = (data) => {
            this.state.parking = data.park;
            console.log('parking', this.state.parking)
        }
        this.eventHandlers.isAutoAnswer = (data) => {
            console.log('###########', data)
            if (data.status === 'success')
                this.state.isAnswered = true;
        }

        this.eventHandlers.updateStatistic = (data) => {
            const timer = setTimeout(() => {
                this.fetchUserData();
                //                this.fetchCallsData();
                //                this.fetchKPIData();
                this.fetchInitialData();
                //                clearInterval(timer);
            }, 3000);

        };
        this.eventHandlers.queueParams = (data) => {
            this.state.QueueParams = data.queue;
            console.log('QueueParams', this.state.QueueParams)
        };
        this.eventHandlers.queueMember = (data) => {
            this.state.QueueMember = data.member;
            console.log('QueueMember', this.state.QueueMember)
        }

        this.eventHandlers.activeCall = (data) => {
            this.state.ActiveCall = data.activeCall;
            // Check for incoming calls to this user's extension
            const incomingCall = data.activeCall.find(call =>
                call.Exten === this.state.myExtn &&
                !call.PrimaryChannel.includes(this.state.myExtn)
            );
            const outGoingCall = data.activeCall.find(call =>
                call.CallerIDNum === this.state.myExtn &&
                call.PrimaryChannel.includes(this.state.myExtn)
            );
            console.log('incomingCall', incomingCall)
            console.log('outGoingCall', outGoingCall)
            console.log('this.state.ActiveCall', this.state.ActiveCall)
            if (incomingCall) {
                incomingCall.Direction = 'incoming';
                this.state.isIncomingCall = true;
                this.state.exChannel = incomingCall.PrimaryChannel;
                if (this.state.status != 'Idle')
                    this.state.myChannel = incomingCall.SecondaryChannel;
                if (this.state.status === 'InUse')
                    this.state.isAnswered = true;
                if (this.state.isSend === false) {
                    this.state.isSend = true;
                    this.autoAnswer();

                }

            }
            if (outGoingCall) {
                outGoingCall.Direction = 'outgoing';
                this.state.exChannel = outGoingCall.SecondaryChannel;
                if (this.state.status != 'Idle')
                    this.state.myChannel = outGoingCall.PrimaryChannel;
                this.state.isIncomingCall = false;
            }
            console.log('my channel:', this.state.myChannel, 'extension:', this.state.exChannel)

            if (data.activeCall.length == 0) {
                this.state.myChannel = null;
                this.state.exChannel = null;
                this.state.isIncomingCall = false;
                this.state.isAnswered = false;
                this.state.isSend = false;
            }


        };

        // Register handlers
        this.socketioService.onServiceEvent('odoo_socketio_connect', this.eventHandlers.odoo_socketio_connect);
        this.socketioService.onServiceEvent('odoo_socketio_disconnect', this.eventHandlers.odoo_socketio_disconnect);
        //        this.socketioService.on('hello', this.eventHandlers.hello);
        this.socketioService.on('PeerStatus', this.eventHandlers.PeerStatus);
        this.socketioService.on('ParkStatus', this.eventHandlers.ParkStatus);
        this.socketioService.on('activeCall', this.eventHandlers.activeCall);
        this.socketioService.on('queueParams', this.eventHandlers.queueParams);
        this.socketioService.on('queueMember', this.eventHandlers.queueMember);
        this.socketioService.on('updateStatistic', this.eventHandlers.updateStatistic)
        this.socketioService.on('isAutoAnswer', this.eventHandlers.isAutoAnswer)
    }

    cleanupEventListeners() {
        for (const [eventName, handler] of Object.entries(this.eventHandlers)) {
            if (handler) {
                if (eventName.startsWith('odoo_socketio_')) {
                    this.socketioService.offServiceEvent(eventName, handler);
                } else {
                    this.socketioService.off(eventName, handler);
                }
                this.eventHandlers[eventName] = null;
            }
        }
    }

    safeEmit(eventName, data) {
        if (this.socketioService.getIsConnected()) {
            this.socketioService.emit(eventName, data);
            return true;
        }
        console.warn(`Cannot emit ${eventName} - Socket.IO not connected`);
        return false;
    }

    async fetchCallsData() {
        console.log('fetchCallsData')
        try {
            const domain = this.buildCallsDomain();
            console.log(domain)
            // First get total count
            this.state.totalCallCount = await this.orm.searchCount(
                "asterisk_plus.call",
                domain
            );
            console.log(this.state.totalCallCount)
            // Then fetch paginated data
            const offset = (this.state.currentPage - 1) * this.state.itemsPerPage;
            this.state.calls = await this.orm.searchRead(
                "asterisk_plus.call",
                domain,
                this.getCallFields(),
                {
                    limit: Number(this.state.itemsPerPage),
                    offset: Number(offset),
                    order: "started desc" // Most recent first
                }
            );
            console.log(this.state.calls)
        } catch (error) {
            console.error("Failed to fetch calls:", error);
            this.state.calls = [];
            this.state.totalCallCount = 0;
        }
    }

    buildCallsDomain() {
        let domain = [];

        // Add filter conditions
        domain = [...domain, ...this.getFilterConditions()];

        // Add date range conditions
        if (this.state.start_date) {
            domain.push(['started', '>=', `${this.state.start_date} 00:00:00`]);
        }
        if (this.state.end_date) {
            domain.push(['started', '<=', `${this.state.end_date} 23:59:59`]);
        }

        // Add user condition
        //        if (this.state.uid) {
        //            domain.push('|', ['calling_user', '=', this.state.uid], ['answered_user', '=', this.state.uid]);
        //        }

        return domain;
    }

    getFilterConditions() {
        const { filter_select } = this.state;

        const filterMap = {
            [FILTER_OPTIONS.ALL_CALLS]: ['|', ['answered_user', '=', this.state.uid], ['calling_user', '=', this.state.uid]],
            //            [FILTER_OPTIONS.INCOMING]: [['direction', '=', 'in']],
            //            [FILTER_OPTIONS.OUTGOING]: [['direction', '=', 'out']],
            [FILTER_OPTIONS.INCOMING]: [['answered_user', '=', this.state.uid]],
            [FILTER_OPTIONS.OUTGOING]: [['calling_user', '=', this.state.uid]],

            [FILTER_OPTIONS.ANSWERED]: [['status', '=', 'answered'], '|', ['answered_user', '=', this.state.uid], ['calling_user', '=', this.state.uid]],
            [FILTER_OPTIONS.MISSED]: [['status', '!=', 'answered'], '|', ['called_users', '=', this.state.uid], ['calling_user', '=', this.state.uid]],
            [FILTER_OPTIONS.PARTNER]: [['partner', '!=', false]],
            [FILTER_OPTIONS.NO_PARTNER]: [['partner', '=', false]],
            [FILTER_OPTIONS.RECORDING]: [['recordings', '!=', false]],
            [FILTER_OPTIONS.INCOMING_ANSWERED]: ['&', ['status', '=', 'answered'], ['direction', '=', 'in']],
            [FILTER_OPTIONS.INCOMING_MISSED]: ['&', ['status', '!=', 'answered'], ['direction', '=', 'in']],
            [FILTER_OPTIONS.INCOMING_NO_ANSWER]: ['&', ['status', '=', 'noanswer'], ['direction', '=', 'in']],
            [FILTER_OPTIONS.INCOMING_BUSY]: ['&', ['status', '=', 'busy'], ['direction', '=', 'in']],
            [FILTER_OPTIONS.INCOMING_FAILED]: ['&', ['status', '=', 'failed'], ['direction', '=', 'in']],
            [FILTER_OPTIONS.INCOMING_PARTNER]: ['&', ['partner', '!=', false], ['direction', '=', 'in']],
            [FILTER_OPTIONS.INCOMING_NO_PARTNER]: ['&', ['partner', '=', false], ['direction', '=', 'in']],
            [FILTER_OPTIONS.OUTGOING_ANSWER]: ['&', ['status', '=', 'answered'], ['direction', '=', 'out']],
            [FILTER_OPTIONS.OUTGOING_MISSED]: ['&', ['status', '!=', 'answered'], ['direction', '=', 'out']],
            [FILTER_OPTIONS.OUTGOING_NO_ANSWER]: ['&', ['status', '=', 'noanswer'], ['direction', '=', 'out']],
            [FILTER_OPTIONS.OUTGOING_BUSY]: ['&', ['status', '=', 'busy'], ['direction', '=', 'out']],
            [FILTER_OPTIONS.OUTGOING_FAILED]: ['&', ['status', '=', 'failed'], ['direction', '=', 'out']],
            [FILTER_OPTIONS.OUTGOING_PARTNER]: ['&', ['partner', '!=', false], ['direction', '=', 'out']],
            [FILTER_OPTIONS.OUTGOING_NO_PARTNER]: ['&', ['partner', '=', false], ['direction', '=', 'out']],

        };

        return filterMap[filter_select] || [];
    }

    getCallFields() {
        return [
            'id', 'is_active', 'started', 'direction', 'partner',
            'calling_number', 'ref', 'ref_name', 'called_number',
            'calling_user', 'answered_user', 'duration_human', 'status',
            'recording_icon', 'direction_icon', 'recordings', 'channels',
            'res_id', 'message_partner_ids', 'activity_user_id'
        ];
    }
    onPageChange(newPage) {
        if (newPage > 0 && newPage <= this.getTotalPages()) {
            this.state.currentPage = newPage;
            this.fetchCallsData();
        }
    }
    getTotalPages() {
        return Math.ceil(this.state.totalCallCount / this.state.itemsPerPage);
    }

    getPaginationRange() {
        const current = this.state.currentPage;
        const total = this.getTotalPages();
        const range = [];

        // Always show first page
        range.push(1);

        // Show pages around current page
        for (let i = Math.max(2, current - 2); i <= Math.min(total - 1, current + 2); i++) {
            range.push(i);
        }

        // Always show last page if different from first
        if (total > 1) {
            range.push(total);
        }

        // Remove duplicates and sort
        return [...new Set(range)].sort((a, b) => a - b);
    }

    //    async getActiveCall(){
    //        let domain = [['is_active','=',true]]
    //        const call = await this.orm.searchRead("asterisk_plus.call",domain);
    //        console.log('+++++++',call)
    //    }

    async fetchKPIData() {
        console.log('fetchKPIData')
        let start_date = null;
        let end_date = null;
        try {
            if (this.state.start_date) {
                start_date = ['started', '>=', `${this.state.start_date} 00:00:00`];
            }
            if (this.state.end_date) {
                end_date = ['started', '<=', `${this.state.end_date} 23:59:59`];
            }
            if (!this.state.uid) return;
            const counts = await this.orm.call('asterisk_plus.user', 'get_my_call_count', [[], this.state.uid, start_date, end_date]);
            this.state.myCalls = counts.myCalls;
            this.state.myAnswered = counts.myAnswered;
            this.state.myMissed = counts.myMissed;
            this.state.myIncoming = counts.myIncoming;
            this.state.myOutgoing = counts.myOutgoing;
        } catch (error) {
            console.error("Failed to fetch KPI data:", error);
        }
    }

    async onChangePeriod() {
        if (this.state.block_period == 10) {
            //            this.state.start_date = null;
            //            this.state.end_date = null;
            this.state.start_date = moment().subtract(0, 'days').format("YYYY-MM-DD");
            this.state.end_date = moment().format("YYYY-MM-DD");
        } else {
            this.state.start_date = moment().subtract(this.state.block_period, 'days').format("YYYY-MM-DD");
            this.state.end_date = moment().format("YYYY-MM-DD");
        }
        this.state.currentPage = 1;
        this.state.itemsPerPage = 10;
        await this.fetchInitialData();
    }

    async onChangeStartDate() {
        this.state.block_period = 10;
        this.state.currentPage = 1;
        this.state.itemsPerPage = 10;
        await this.fetchInitialData();
    }

    async onFilterChange() {
        this.state.currentPage = 1;
        this.state.itemsPerPage = 10;
        await this.fetchCallsData();
    }

    clearPeriodFilter(e) {
        this.state.block_period = 0;
        this.state.currentPage = 1;
        this.state.itemsPerPage = 10;
        this.onChangePeriod();
    }
    clearFilterSelect(e) {
        this.state.currentPage = 1;
        this.state.itemsPerPage = 10;
        this.state.filter_select = 0;
        this.fetchCallsData();
    }
    async onChangeItemsPerPage(e) {
        this.state.currentPage = 1;
        this.fetchCallsData();
    }
    OpenContacts(e) {
        e.stopPropagation()
        this.action.doAction({
            name: 'Contacts',
            //res_id: id,
            res_model: 'res.partner',
            target: 'current',
            type: 'ir.actions.act_window',
            views: [[false, 'kanban'], [false, 'form'], [false, 'list']],
            domain: [],
        })
    }

    _onClick_login_dashboard(e) {
        e.stopPropagation();
        self = this;
        bootbox.prompt({
            title: 'Log In Call Center',
            centerVertical: true,
            value: self.state.myExtn,
            buttons: {
                cancel: {
                    label: 'NO, GO BACK',
                    className: 'btn-primary'
                },
                confirm: {
                    label: 'YES, I\'M SURE',
                    className: 'btn-danger'
                }
            },
            callback: function (result) {
                if (result) {
                    self.orm.call('asterisk_plus.user', 'login_dashboard', [[], result]);
                    self.state.isLogin = true;
                }
            }
        });
    }

    _onClick_logout_dashboard(e) {
        e.stopPropagation();
        self = this;
        bootbox.confirm({//Popup to conform delete
            message: "Are you sure you want to Log Out?",
            title: "Log Out confirmation",
            buttons: {
                cancel: {
                    label: 'NO, GO BACK',
                    className: 'btn-primary'
                },
                confirm: {
                    label: 'YES, I\'M SURE',
                    className: 'btn-danger'
                }
            },
            callback: function (result) {//Function to unlink block
                if (result) {
                    self.orm.call('asterisk_plus.user', 'login_dashboard', [[], result]);
                    self.state.isLogin = false;
                } else {
                    // Do nothing
                }
            }
        });
    }

    _onClick_hangup(e, channel) {
        if (channel != '')
            this.orm.call('asterisk_plus.user', 'on_dashboard_hangup', [[], channel],)
        this.state.myChannel = null;
        this.state.exChannel = null;
    }

    _onClick_dnd(e) {
        e.stopPropagation();
        self = this;
        if (!this.state.isDND) {
            bootbox.confirm({//Popup to conform delete
                message: "Are you sure you want to Make DND On ?",
                title: "Do Not Disturb confirmation",
                buttons: {
                    cancel: {
                        label: 'NO, GO BACK',
                        className: 'btn-info'
                    },
                    confirm: {
                        label: 'YES, I\'M SURE',
                        className: 'btn-warning'
                    }
                },
                callback: function (result) {//Function to unlink block
                    if (result) {
                        self.state.isDND = true
                        self.orm.call('asterisk_plus.user', 'on_click_dnd', [[], self.state.myExtn],)
                        //                                const peer = self.state.SipPeers.find(peer => peer.name === self.state.myExtn);
                        //                                peer.is_dnd = true;
                        //                                self.fetchUserData();
                    }
                }
            });
        } else {
            bootbox.confirm({
                message: "Are you sure you want to Make DND Off ?",
                title: "Do Not Disturb confirmation",
                buttons: {
                    cancel: {
                        label: 'NO, GO BACK',
                        className: 'btn-primary'
                    },
                    confirm: {
                        label: 'YES, I\'M SURE',
                        className: 'btn-warning'
                    }
                },
                callback: function (result) {//Function to unlink block
                    if (result) {
                        self.state.isDND = false
                        self.orm.call('asterisk_plus.user', 'on_click_dnd', [[], self.state.myExtn],);

                        //                                const peer = self.state.SipPeers.find(peer => peer.name === self.state.myExtn);
                        //                                peer.is_dnd = false;
                        //                                self.fetchUserData();
                    }
                }
            });


        }

    }
    _onClick_TransferCall(e, channel) {
        e.stopPropagation();
        self = this;
        bootbox.prompt({
            title: 'Transfer Call To ...?',
            centerVertical: true,
            buttons: {
                cancel: {
                    label: 'NO, GO BACK',
                    className: 'btn-primary'
                },
                confirm: {
                    label: 'YES, I\'M SURE',
                    className: 'btn-danger'
                }
            },
            callback: function (result) {
                if (result) {
                    self.orm.call('asterisk_plus.user', 'on_click_transfer', [[], result, channel]);
                }
            }
        });

    }
    _onClick_set_cw(e) {
        e.stopPropagation();
        self = this;
        if (!this.state.isCW) {
            bootbox.confirm({//Popup to conform delete
                message: "Are you sure you want to Make Call Waiting On ?",
                title: "Call Waiting confirmation",
                buttons: {
                    cancel: {
                        label: 'NO, GO BACK',
                        className: 'btn-info'
                    },
                    confirm: {
                        label: 'YES, I\'M SURE',
                        className: 'btn-warning'
                    }
                },
                callback: function (result) {//Function to unlink block
                    if (result) {
                        self.state.isCW = true;
                        self.orm.call('asterisk_plus.user', 'on_click_set_cw', [[], self.state.myExtn]);
                    }
                }
            });
        } else {
            bootbox.confirm({
                message: "Are you sure you want to Make Make Call Waiting Off ?",
                title: "Call Waiting confirmation",
                buttons: {
                    cancel: {
                        label: 'NO, GO BACK',
                        className: 'btn-primary'
                    },
                    confirm: {
                        label: 'YES, I\'M SURE',
                        className: 'btn-warning'
                    }
                },
                callback: function (result) {//Function to unlink block
                    if (result) {
                        self.state.isCW = false;
                        self.orm.call('asterisk_plus.user', 'on_click_set_cw', [[], self.state.myExtn]);
                    }
                }
            });


        }
    }
    _onClick_set_AA(e) {
        e.stopPropagation();
        //        const inputOptions = [{text: 'Default',value: '0'},{text: '1',value: '1'},{text: '2',value: '2'},{text: '3',value: '3'}];
        console.log('this.state.AutoAnswer', this.state.AutoAnswer)
        self = this;
        if (!this.state.AutoAnswer) {
            bootbox.prompt({//Popup to conform delete
                title: 'Auto Answer On ...Ring Timer (0 => 120)?',
                centerVertical: true,
                value: self.state.ringTime,
                inputType: 'number',
                buttons: {
                    cancel: {
                        label: 'NO, GO BACK',
                        className: 'btn-primary'
                    },
                    confirm: {
                        label: 'YES, I\'M SURE',
                        className: 'btn-danger'
                    }
                },
                callback: function (result) {
                    if (!result == '' && result >= 0 && result <= 120) {
                        self.state.AutoAnswer = true;
                        self.orm.call('asterisk_plus.user', 'on_click_set_aa', [[], result]);
                        self.state.ringTime = result;
                    }

                }
            });
        } else {
            bootbox.confirm({
                message: "Are you sure you want to Make Make Auto Answer Off ?",
                title: "Auto Answer confirmation",
                buttons: {
                    cancel: {
                        label: 'NO, GO BACK',
                        className: 'btn-primary'
                    },
                    confirm: {
                        label: 'YES, I\'M SURE',
                        className: 'btn-warning'
                    }
                },
                callback: function (result) {//Function to unlink block
                    if (result) {
                        self.state.AutoAnswer = false;
                        self.orm.call('asterisk_plus.user', 'on_click_set_aa', [[], result]);
                        console.log(self.state.AutoAnswer)
                    }
                }
            });
        }

    }

    _onClick_set_cfw(e) {
        e.stopPropagation();
        this.action.doAction({
            name: 'Call Forward',
            res_model: 'asterisk_plus.call_forward_wizard',
            target: 'new',
            type: 'ir.actions.act_window',
            views: [[false, 'form']],
            domain: [],
            context: {
                'active_ids': this.state.uid,
            }
        })
    }

    _onClick_CallBarging(e, activeCall = null) {
        e.stopPropagation();
        const callToMonitor = activeCall || (this.state.ActiveCall.length > 0 ? this.state.ActiveCall[0] : null);
        if (!callToMonitor) {
            console.warn("No active calls available for barging");
            return;
        }
        // Prepare the context with default values
        const context = {
            'default_active_call_id': callToMonitor.PrimaryUniqueid, // The extension being monitored
            'default_spy_mode': 'listen', // Default spy mode
        };
        this.action.doAction({
            name: 'Call Monitor',
            res_model: 'asterisk_plus.call_monitoring_wizard',
            target: 'new',
            type: 'ir.actions.act_window',
            views: [[false, 'form']],
            context: context

        })
    }

    _onClick_ParkCall(e, activeCall = null) {
        e.stopPropagation();
        self = this;
        self.orm.call('asterisk_plus.user', 'set_call_parking', [[], activeCall, self.state.myExtn]);
        self.myChannel = null;
    }

    _onClick_UnParkCall(e, activeCall = null) {
        e.stopPropagation();
        self = this;
        if (!this.state.myChannel)
            this.orm.call('asterisk_plus.user', 'set_call_un_parking', [[], activeCall, this.state.myExtn]);
    }

    _OpenUserCalls(e, id) {
        e.stopPropagation()
        this.action.doAction({
            name: id,
            res_id: id,
            res_model: 'asterisk_plus.call',
            target: 'current',
            type: 'ir.actions.act_window',
            views: [[false, 'form']],
            domain: [],
        })

    }
    async loadSoftPhoneConfig() {
        try {
            if (this.isValidSoftPhonePath(this.state.softPhonePath)) { console.log('SoftPhone Loading config successful'); }
            else {
                console.error('Invalid SoftPhone path configured, go to user/SoftPhone Configuration');
            }
        } catch (error) {
            console.error("Failed to load SoftPhone config:", error);
        }
    }
    async autoAnswer(e) {
        const ringTime = this.state.ringTime * 1000;
        if (navigator.userAgent.indexOf('Windows') === -1) {
            console.warn("SoftPhone commands only work on Windows");
            return false;
        }
        if (this.isValidSoftPhonePath(this.state.softPhonePath) && this.state.isIncomingCall) {
            if (this.state.AutoAnswer && this.state.softPhonePath) {
                this.safeEmit('auto_answer', { 'path': this.state.softPhonePath, 'command': 'answer', 'timeout': ringTime });
            };

        } else {
            console.error('Invalid SoftPhone path configured, go to user/SoftPhone Configuration');
        }
    }
    async answerCall(e) {
        if (navigator.userAgent.indexOf('Windows') === -1) {
            console.warn("SoftPhone commands only work on Windows");
            return false;
        }
        if (this.isValidSoftPhonePath(this.state.softPhonePath) && this.state.isIncomingCall) {
            //           await this.orm.call('asterisk_plus.user', 'execute_soft_phone_command', [[], "answer"],);
            this.safeEmit('auto_answer', { 'path': this.state.softPhonePath, 'command': 'answer', 'timeout': 'now' });
            //            this.state.isAnswered = true;
        } else {
            console.error('Invalid SoftPhone path configured, go to user/SoftPhone Configuration');
        }

        //        const iframe = document.createElement('iframe');
        //        iframe.src = `microsip://201`;
        //        document.body.appendChild(iframe);
        //        setTimeout(() => iframe.remove(), 1000);
        //        console.log(iframe)

    }

    isValidSoftPhonePath(path) {
        return path &&
            path.toLowerCase().endsWith('microsip.exe') &&
            path.startsWith('C:\\');
    }


}
//AdminCallCenterDashboard.components = { KpiCard, ChartRenderer }
registry.category('actions').add("admin_dashboard", AdminCallCenterDashboard)