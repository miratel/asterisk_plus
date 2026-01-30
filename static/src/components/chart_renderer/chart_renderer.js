/** @odoo-module */
import { useService } from "@web/core/utils/hooks"
import { registry } from "@web/core/registry"
import { loadJS } from "@web/core/assets"
const { Component, onWillStart, useRef, onMounted, useEffect, onWillUnmount } = owl
import { getColor } from "@web/views/graph/colors"

export class ChartRenderer extends Component {
	setup() {
		this.chartRef = useRef("chart")
		onWillStart(async () => {
			await loadJS("https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.0/chart.umd.min.js")

		})

		onMounted(() => this.renderChart())
		useEffect(() => {
			this.renderChart()
		}, () => [this.props.block.x_axis])

		onWillUnmount(() => {
			if (this.chart) {
				this.chart.destroy()
			}

		})
		this.action = useService('action')
	}


	get_colors(x_axis) {//Function fetch random color values and set chart color
		return x_axis.map(() => `rgb(${Math.floor(Math.random() * 255)}, ${Math.floor(Math.random() * 255)}, ${Math.floor(Math.random() * 255)})`);
	}


	renderChart() {
		const old_chartjs = document.querySelector('script[src="/web/static/lib/Chart/Chart.js"]')
		if (old_chartjs) {
			return
		}
		if (this.chart) {
			this.chart.destroy()

		}
		var block = this.props.block
		var type = block['graph_type']
		var chart_type = 'this.get_values_' + `${block['graph_type']}(block)`
		if (!('x_axis' in block)) {
			return false
		}
		if (block['type'] == 'graph') {
			console.log('++++++++++++', block)
			this.chart = new Chart(this.chartRef.el,
				{
					type: this.props.type,
					data: eval(chart_type)[0],
					options: eval(chart_type)[1],
				});
		}

	}

	get_values_bar(block) {//Set bar chart label, color, data and options. And return data and options
		var labels = []
		for (var i = 0; i < block['x_axis'].length; i++) {
			//if (block['x_axis'][i])

			if (block['x_axis'][i]) {
				labels[i] = block['x_axis'][i][0].toUpperCase() + block['x_axis'][i].substr(1)
			} else {
				labels[i] = block['x_axis'][i]
			}
			if (labels[i] === 'Noanswer')
				labels[i] = 'No Answer'
		}

		var data = {
			labels: labels,
			datasets: [{
				label: '',
				data: block['y_axis'],
				backgroundColor: this.get_colors(block['x_axis']),
				//backgroundColor: ['#0fc35c','#6de10a','#e1cf0a','#e10a7f','#9c0ae1','#23088e','#f50707'],
				//backgroundColor: getColor(block['x_axis']),
				borderColor: 'rgba(200, 200, 200, 0.75)',
				borderWidth: 1
				//hoverOffset: 4
			}]
		};
		var options = {
			onClick: (e) => {
				this.onClick(e, block)
				// console.log(e)
				// const active = e.chart.getActiveElements()
				// console.log(active)
				// console.log(active.length)
				// if (active.length > 0){
				// const label = e.chart.data.labels[active[0].index]
				// console.log(label)
				// }
			},
			scales: {
				y: {
					beginAtZero: true
				}

			},
			plugins: {
				legend: {
					position: '',
				},
				title: {
					display: false,
					text: 'Chart.js Doughnut Chart'
				}
			}

		};
		return [data, options];
	}


	get_values_pie(block) {//Set pie chart data and options. And return data and options.
		//var block = this.props.block
		var labels = []
		for (var i = 0; i < block['x_axis'].length; i++) {
			//if (block['x_axis'][i])

			if (block['x_axis'][i]) {
				labels[i] = block['x_axis'][i][0].toUpperCase() + block['x_axis'][i].substr(1)
			} else {
				labels[i] = block['x_axis'][i]
			}
			if (labels[i] === 'Noanswer')
				labels[i] = 'No Answer'
		}
		var data = {
			labels: labels,
			datasets: [{
				label: '',
				data: block['y_axis'],
				//backgroundColor: this.get_colors(block['x_axis']),
				backgroundColor: getColor(block['x_axis']),
				hoverOffset: 4
			}]
		};
		var options = {
			onClick: (e) => {
				this.onClick(e, block)
				// console.log(e)
				// const active = e.chart.getActiveElements()
				// console.log(active.length)
				// if (active.length > 0){
				// const label = e.chart.data.labels[active[0].index]
				// console.log(label)
				// }
			},
		};
		return [data, options];
	}
	get_values_line(block) {//Set line chart label, data and options. And return data and options.
		var labels = []
		for (var i = 0; i < block['x_axis'].length; i++) {
			//if (block['x_axis'][i])

			if (block['x_axis'][i]) {
				labels[i] = block['x_axis'][i][0].toUpperCase() + block['x_axis'][i].substr(1)
			} else {
				labels[i] = block['x_axis'][i]
			}
			if (labels[i] === 'Noanswer')
				labels[i] = 'No Answer'
		}
		var data = {
			labels: labels,
			datasets: [{
				label: '',
				data: block['y_axis'],
				fill: false,
				borderColor: 'rgb(75, 192, 192)',
				tension: 0.1
			}]
		};
		var options = {
			onClick: (e) => {
				this.onClick(e, block)
				// console.log(e)
				// const active = e.chart.getActiveElements()
				// console.log(active.length)
				// if (active.length > 0){
				// const label = e.chart.data.labels[active[0].index]
				// console.log(label)
				// }
			},
		};
		return [data, options];
	}
	get_values_doughnut(block) {// Set doughnut chart data and options. And return data and options.
		var labels = []
		for (var i = 0; i < block['x_axis'].length; i++) {
			//if (block['x_axis'][i])

			if (block['x_axis'][i]) {
				labels[i] = block['x_axis'][i][0].toUpperCase() + block['x_axis'][i].substr(1)
			} else {
				labels[i] = block['x_axis'][i]
			}
			if (labels[i] === 'Noanswer')
				labels[i] = 'No Answer'
		}
		var data = {
			labels: labels,
			datasets: [{
				label: '',
				data: block['y_axis'],
				backgroundColor: getColor(block['x_axis']),
				hoverOffset: 4
			}]
		};
		var options = {
			onClick: (e) => {
				this.onClick(e, block)
				// console.log(e)
				// const active = e.chart.getActiveElements()
				// console.log(active.length)
				// if (active.length > 0){
				// const label = e.chart.data.labels[active[0].index]
				// console.log(label)
				// }
			},
		};
		return [data, options];
	}
	get_values_polarArea(block) {// Set polarArea chart data and options. And return data and options.
		var labels = []
		for (var i = 0; i < block['x_axis'].length; i++) {
			//if (block['x_axis'][i])

			if (block['x_axis'][i]) {
				labels[i] = block['x_axis'][i][0].toUpperCase() + block['x_axis'][i].substr(1)
			} else {
				labels[i] = block['x_axis'][i]
			}
			if (labels[i] === 'Noanswer')
				labels[i] = 'No Answer'
		}
		var data = {
			labels: labels,
			datasets: [{
				label: '',
				data: block['y_axis'],
				backgroundColor: getColor(block['x_axis']),
				hoverOffset: 4
			}]
		};
		var options = {
			onClick: (e) => {
				this.onClick(e, block)
				// console.log(e)
				// const active = e.chart.getActiveElements()
				// console.log(active.length)
				// if (active.length > 0){
				// const label = e.chart.data.labels[active[0].index]
				// console.log(label)
				// }
			},
		};
		return [data, options];
	}
	get_values_radar(block) {// Set radar chart data and options. And return data and options.
		var labels = []
		for (var i = 0; i < block['x_axis'].length; i++) {
			//if (block['x_axis'][i])

			if (block['x_axis'][i]) {
				labels[i] = block['x_axis'][i][0].toUpperCase() + block['x_axis'][i].substr(1)
			} else {
				labels[i] = block['x_axis'][i]
			}
			if (labels[i] === 'Noanswer')
				labels[i] = 'No Answer'
		}
		var data = {
			labels: labels,
			datasets: [{
				label: '',
				data: block['y_axis'],
				fill: true,
				backgroundColor: 'rgba(255, 99, 132, 0.2)',
				borderColor: 'rgb(255, 99, 132)',
				pointBackgroundColor: 'rgb(255, 99, 132)',
				pointBorderColor: '#fff',
				pointHoverBackgroundColor: '#fff',
				pointHoverBorderColor: 'rgb(255, 99, 132)'
			}]
		};
		var options = {
			elements: {
				line: {
					borderWidth: 3
				}
			},
			onClick: (e) => {
				this.onClick(e, block)
				// console.log(e)
				// const active = e.chart.getActiveElements()
				// console.log(active.length)
				// if (active.length > 0){
				// const label = e.chart.data.labels[active[0].index]
				// console.log(label)
				// }
			},
		};
		return [data, options];
	}

	onClick(e) {
		const active = e.chart.getActiveElements()
		var block = this.props.block
		var domain = [];
		//console.log('333333',e.chart.data.labels)
		//console.log('333333',block['x_axis'][active[0].index])
		if (active.length > 0) {

			const label = e.chart.data.labels[active[0].index]
			if (block['group_by_id'])
				domain = [[block['group_by_id'], '=', block['x_axis'][active[0].index]]];
			if (block['filter'][0])
				//console.log(block['filter'][0][0],block['filter'][0][1],block['filter'][0][2])
				if (block['filter'][0])
					domain.push([block['filter'][0][0], block['filter'][0][1], block['filter'][0][2]])
			var context = {}
			var context = 'search_default_' + `${block['x_axis'][active[0].index]}`
			//context = {'search_default_'+block['x_axis'][active[0].index]:1}
			console.log(domain)
			this.action.doAction({
				name: label,
				domain: domain,
				//context: {context:1,},
				res_model: block['model_name'],
				target: 'current',
				type: 'ir.actions.act_window',
				views: [[false, 'list'], [false, 'form']],
			})


		}
	}

}

ChartRenderer.template = "ChartRenderer"
