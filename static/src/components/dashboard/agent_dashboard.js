/** @odoo-module **/
import { useService } from "@web/core/utils/hooks"
import { registry } from "@web/core/registry"
import { KpiCard } from "@asterisk_plus/components/kpi_card/kpi_card"
import { ChartRenderer } from "@asterisk_plus/components/chart_renderer/chart_renderer"
import { loadJS } from "@web/core/assets"
const { Component, onWillStart, onMounted, onWillUnmount, useState, EventBus, } = owl;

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

export class AgentCallCenterDashboard extends Component {
    static template = "agent_dashboard"
    static components = { KpiCard, ChartRenderer}

    setup() {
        this.socketioService = useService('socketio_service');
        this.orm = useService('orm');
        this.action = useService('action');
        this.rpc = useService('rpc');

        this.state = useState({
            // Data states
            SipPeers: [],
            ActiveCall: [],
            QueueParams: [],
            QueueMember: [],
            users: [],
            calls: [],
            userId:[],
            parking: [],
            status: null,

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
            totalCallCount: 0
        });
        this.eventHandlers = {
            hello: null,
            PeerStatus: null,
            ParkStatus: null,
            activeCall: null,
            queueParams: null,
            queueMember: null,
            updateStatistic: null,
            odoo_socketio_connect: null,
            odoo_socketio_disconnect: null,
            notification: null
        };

        onWillStart(() => this.initializeDashboard());
        onWillUnmount(() => this.cleanupEventListeners());
    }
    async initializeDashboard() {
        try {

            this.state.isLoading = true;
            await this.fetchUserData();
            this.setupSocketListeners();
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
        try {
            const [userId, users] = await Promise.all([
                this.orm.call('asterisk_plus.user', 'get_user_id', [[]]),
                this.orm.searchRead("asterisk_plus.user", [], [
                    "exten", "user", "phone", "channels",
                    "user_call_count", "status", "ip_address",
                    "last_update", "state_icon"
                ])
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
            this.state.users = users;
            console.log('userId',userId)
            console.log('users',users)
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
        this.safeEmit('event_name', { 'key': 'value' });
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
            this.state.SipPeers = data.peers;
            this.state.status = this.state.SipPeers.filter(k => k.name == this.state.myExtn)[0].status;
            if (this.state.status == 'OK')
                this.state.myChannel = null;
            console.log('SipPeers',this.state.SipPeers)
        };
        this.eventHandlers.ParkStatus = (data) => {
            this.state.parking = data.park;
            console.log('parking',this.state.parking)
        }

        this.eventHandlers.updateStatistic = (data) => {
            const timer = setInterval(() => {
                this.fetchUserData();
//                this.fetchCallsData();
//                this.fetchKPIData();
                this.fetchInitialData();
                clearInterval(timer);
            }, 3000);

        };
        this.eventHandlers.queueParams = (data) => {
            this.state.QueueParams = data.queue;
             console.log('QueueParams',this.state.QueueParams)
        };
        this.eventHandlers.queueMember = (data) =>{
            this.state.QueueMember = data.member;
            console.log('QueueMember',this.state.QueueMember)
        }

        this.eventHandlers.activeCall = (data) => {
            this.state.ActiveCall = data.activeCall;
            console.log('activeCall',data.activeCall)
            if (data.activeCall.length > 0 ){
                for(let i=0; i< data.activeCall.length; i++){
                    if (data.activeCall[i].calleridname == this.state.myExtn){
                        this.state.exChannel = data.activeCall[i].exten_channel;
                        if(this.state.status != 'OK')
                            this.state.myChannel = data.activeCall[i].channel;
                    }
                    if (data.activeCall[i].exten == this.state.myExtn){
                        this.state.exChannel =data.activeCall[i].channel;
                        if(this.state.status != 'OK')
                            this.state.myChannel = data.activeCall[i].exten_channel;
                    }

                }
                console.log('my channel:', this.state.myChannel, 'extension:', this.state.exChannel)
            }
            if (data.activeCall.length == 0 ){
                this.state.myChannel = null;
                this.state.exChannel = null;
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
            [FILTER_OPTIONS.ALL_CALLS]: ['|',['answered_user', '=', this.state.uid],['calling_user', '=', this.state.uid]],
            [FILTER_OPTIONS.INCOMING]: [['answered_user', '=', this.state.uid]],
            [FILTER_OPTIONS.OUTGOING]: [['calling_user', '=', this.state.uid]],

            [FILTER_OPTIONS.ANSWERED]: [['status', '=', 'answered'],'|',['answered_user', '=', this.state.uid],['calling_user', '=', this.state.uid]],
            [FILTER_OPTIONS.MISSED]: [['status', '!=', 'answered'],'|',['called_users', '=', this.state.uid],['calling_user', '=', this.state.uid]],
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
                const counts = await this.orm.call('asterisk_plus.user', 'get_my_call_count', [[],this.state.uid,start_date,end_date]);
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
        if (this.state.block_period == 10 ) {
//            this.state.start_date = null;
//            this.state.end_date = null;
              this.state.start_date = moment().subtract(0, 'days').format("YYYY-MM-DD");
              this.state.end_date = moment().format("YYYY-MM-DD");
        }  else  {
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

    clearPeriodFilter(e){
        this.state.block_period = 0;
        this.state.currentPage = 1;
        this.state.itemsPerPage = 10;
        this.onChangePeriod();
    }
    clearFilterSelect(e){
       this.state.currentPage = 1;
       this.state.itemsPerPage = 10;
       this.state.filter_select = 0;
       this.fetchCallsData();
    }
    async onChangeItemsPerPage(e){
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

	_onClick_login_dashboard(e){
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
            callback: function(result){
                if (result){
                    self.orm.call('asterisk_plus.user', 'login_dashboard', [[],result]);
                    self.state.isLogin = true;
                }
            }
        });
	}

	_onClick_logout_dashboard(e){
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
                        self.orm.call('asterisk_plus.user', 'login_dashboard', [[],result]);
                        self.state.isLogin = false;
                    } else {
                        // Do nothing
                    }
                }
            });
	}

	_onClick_hangup(e,channel){
	   if (channel != '')
	        this.orm.call('asterisk_plus.user', 'on_dashboard_hangup', [[], channel],)
	        this.state.myChannel = null;
	        this.state.exChannel = null;
	}

	_onClick_dnd(e){
        e.stopPropagation();
        self = this;
        if (!this.state.isDND){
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
                                self.orm.call('asterisk_plus.user', 'on_click_dnd', [[], self.state.myExtn],)
                        }
                    }
                });


        }

	}
	_onClick_TransferCall(e,channel){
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
            callback: function(result){
                if (result){
                    self.orm.call('asterisk_plus.user', 'on_click_transfer', [[],result,channel]);
                }
            }
        });

	}
	_onClick_set_cw(e){
        e.stopPropagation();
        self = this;
            if (!this.state.isCW){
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
                                    self.orm.call('asterisk_plus.user', 'on_click_set_cw', [[],self.state.myExtn]);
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
                                    self.orm.call('asterisk_plus.user', 'on_click_set_cw', [[],self.state.myExtn]);
                            }
                        }
                    });


            }
    }

    _onClick_set_cfw(e){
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

    _onClick_CallBarging(e,activeCall = null){
        e.stopPropagation();
        const callToMonitor = activeCall || (this.state.ActiveCall.length > 0 ? this.state.ActiveCall[0] : null);
        if (!callToMonitor) {
            console.warn("No active calls available for barging");
            return;
        }
        // Prepare the context with default values
        const context = {
        'default_active_call_id': callToMonitor.uniqueid, // The extension being monitored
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

    _onClick_ParkCall(e,activeCall = null){
        e.stopPropagation();
        self = this;
        self.orm.call('asterisk_plus.user', 'set_call_parking', [[],activeCall,self.state.myExtn]);
    }

    _onClick_UnParkCall(e,activeCall = null){
        e.stopPropagation();
        self = this;
        if (!this.state.myChannel)
            this.orm.call('asterisk_plus.user', 'set_call_un_parking', [[],activeCall,this.state.myExtn]);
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


}
registry.category('actions').add("agent_dashboard", AgentCallCenterDashboard)