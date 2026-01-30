///** @odoo-module **/
//import { useService } from "@web/core/utils/hooks"
//import { registry } from "@web/core/registry"
//import { KpiCard } from "@asterisk_plus/components/kpi_card/kpi_card"
//import { ChartRenderer } from "@asterisk_plus/components/chart_renderer/chart_renderer"
//import { loadJS } from "@web/core/assets"
//const { Component, onWillStart, onMounted, onWillUnmount, useState, EventBus, } = owl;
//
//const PERIODS = {
//    TODAY: 0,
//    YESTERDAY: 1,
//    LAST_7_DAYS: 7,
//    LAST_30_DAYS: 30,
//    LAST_90_DAYS: 90,
//    LAST_365_DAYS: 365
//};
//
//const FILTER_OPTIONS = {
//    ALL_CALLS: '0',
//    INCOMING: 'incoming',
//    OUTGOING: 'outgoing',
//    ANSWERED: 'answered',
//    MISSED: 'missed',
//    PARTNER: 'partner',
//    NO_PARTNER: 'nopartner',
//    RECORDING: 'recording',
//    INCOMING_ANSWERED: 'incoming_answer',
//    INCOMING_MISSED: 'incoming_missed',
//    INCOMING_NO_ANSWER: 'incoming_noanswer',
//    INCOMING_BUSY: 'incoming_busy',
//    INCOMING_FAILED: 'incoming_failed',
//    INCOMING_PARTNER: 'incoming_partner',
//    INCOMING_NO_PARTNER: 'incoming_nopartner',
//    OUTGOING_ANSWER: 'outgoing_answer',
//    OUTGOING_MISSED: 'outgoing_missed',
//    OUTGOING_NO_ANSWER: 'outgoing_noanswer',
//    OUTGOING_BUSY: 'outgoing_busy',
//    OUTGOING_FAILED: 'outgoing_failed',
//    OUTGOING_PARTNER: 'outgoing_partner',
//    OUTGOING_NO_PARTNER: 'outgoing_nopartner',
//};
//
//export class UserCallCenterDashboard extends Component {
//    static template = "user_dashboard"
//    static components = { KpiCard, ChartRenderer}
//
//    setup() {
//        this.socketioService = useService('socketio_service');
//        this.orm = useService('orm');
//        this.action = useService('action');
//        this.rpc = useService('rpc');
//
//        this.state = useState({
//            // Data states
//            SipPeers: [],
//            ActiveCall: [],
//            QueueParams: [],
//            QueueMember: [],
//            users: [],
//            calls: [],
//            userId:[],
//            parking: [],
//            status: null,
//
//            // Filter states
//            uid: null,
//            myExtn: null,
//            loginExtn: null,
//            isLogin: false,
//            myChannel: null,
//            exChannel: null,
//            isDND: false,
//            isCW: false,
//            isSpy: false,
//            filter_select: FILTER_OPTIONS.ALL_CALLS,
//            block_period: PERIODS.TODAY,
//            start_date: moment().format("YYYY-MM-DD"),
//            end_date: moment().format("YYYY-MM-DD"),
//
//            // KPI states
//            myCalls: 0,
//            myAnswered: 0,
//            myMissed: 0,
//            myIncoming: 0,
//            myOutgoing: 0,
//
//            // UI states
//            isLoading: false,
//            isConnected: false,
//
//            currentPage: 1,
//            itemsPerPage: 10, // Can be made configurable
//            totalCallCount: 0
//        });
//        this.eventHandlers = {
//            hello: null,
//            PeerStatus: null,
//            ParkStatus: null,
//            activeCall: null,
//            queueParams: null,
//            queueMember: null,
//            updateStatistic: null,
//            odoo_socketio_connect: null,
//            odoo_socketio_disconnect: null,
//            notification: null
//        };
//
////        onWillStart(() => this.initializeDashboard());
////        onWillUnmount(() => this.cleanupEventListeners());
//    }
//
//}
//registry.category('actions').add("user_dashboard", UserCallCenterDashboard)

/** @odoo-module **/
import { registry } from "@web/core/registry"
import { useService } from "@web/core/utils/hooks"
const { Component, onWillStart, useState } = owl;

export class UserDashboard extends Component {
    static template = "asterisk_plus.UserDashboard"

    setup() {
        this.orm = useService("orm");
        this.action = useService("action");
        this.state = useState({
            dashboard: null,
            isLoading: true,
            config: {}
        });

        onWillStart(async () => {
            await this.loadDashboard();
        });
    }

    async loadDashboard() {
        try {
            const dashboardId = this.props.params.dashboard_id;
            this.state.dashboard = await this.orm.read(
                "asterisk_plus.user_dashboard",
                [dashboardId],
                ["name", "config", "user_id"]
            )[0];

            if (this.state.dashboard.config) {
                this.state.config = JSON.parse(this.state.dashboard.config);
            }
        } catch (error) {
            console.error("Failed to load dashboard:", error);
        } finally {
            this.state.isLoading = false;
        }
    }
}

registry.category("actions").add("user_dashboard", UserDashboard);