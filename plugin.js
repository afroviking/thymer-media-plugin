/**
 * Reading & Media Tracker Plugin
 * 
 * Track books, movies, and TV shows with custom views and automatic metadata fetching
 */

class Plugin extends CollectionPlugin {
	
	onLoad() {
		// Inject custom CSS for gallery cards
		this.ui.injectCSS(`
			/* Gallery Card Enhancements */
			.media-gallery-card {
				position: relative;
				border-radius: 12px;
				overflow: hidden;
				transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
				background: var(--bg-default);
				border: 1px solid var(--border-default);
			}
			
			.media-gallery-card:hover {
				transform: translateY(-4px);
				box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
				border-color: var(--border-hover);
			}
			
			.media-card-cover {
				width: 100%;
				aspect-ratio: 2/3;
				object-fit: cover;
				background: linear-gradient(135deg, var(--bg-hover) 0%, var(--bg-default) 100%);
				display: flex;
				align-items: center;
				justify-content: center;
			}
			
			.media-card-cover img {
				width: 100%;
				height: 100%;
				object-fit: cover;
			}
			
			.media-card-cover-placeholder {
				width: 100%;
				height: 100%;
				display: flex;
				align-items: center;
				justify-content: center;
				color: var(--text-muted);
				font-size: 48px;
			}
			
			.media-card-content {
				padding: 12px;
				display: flex;
				flex-direction: column;
				gap: 8px;
			}
			
			.media-card-title {
				font-weight: 600;
				font-size: 14px;
				line-height: 1.4;
				color: var(--text-default);
				display: -webkit-box;
				-webkit-line-clamp: 2;
				-webkit-box-orient: vertical;
				overflow: hidden;
				margin: 0;
			}
			
			.media-card-meta {
				display: flex;
				align-items: center;
				gap: 8px;
				flex-wrap: wrap;
				font-size: 12px;
			}
			
			.media-card-type-badge {
				display: inline-flex;
				align-items: center;
				gap: 4px;
				padding: 2px 8px;
				border-radius: 12px;
				font-size: 11px;
				font-weight: 500;
				background: var(--bg-hover);
				color: var(--text-muted);
			}
			
			.media-card-status-badge {
				display: inline-flex;
				align-items: center;
				gap: 4px;
				padding: 2px 8px;
				border-radius: 12px;
				font-size: 11px;
				font-weight: 500;
			}
			
			.media-card-status-badge.want-to {
				background: var(--enum-stone-bg);
				color: var(--enum-stone-fg);
			}
			
			.media-card-status-badge.in-progress {
				background: var(--enum-cyan-bg);
				color: var(--enum-cyan-fg);
			}
			
			.media-card-status-badge.completed {
				background: var(--enum-green-bg);
				color: var(--enum-green-fg);
			}
			
			.media-card-rating {
				display: flex;
				align-items: center;
				gap: 2px;
				color: var(--text-muted);
			}
			
			.media-card-rating-star {
				font-size: 12px;
				color: var(--enum-orange-bg);
			}
			
			.media-card-rating-star.empty {
				color: var(--border-default);
			}
			
			.media-card-overlay {
				position: absolute;
				top: 0;
				left: 0;
				right: 0;
				bottom: 0;
				background: linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.7) 100%);
				opacity: 0;
				transition: opacity 0.3s ease;
				pointer-events: none;
			}
			
			.media-gallery-card:hover .media-card-overlay {
				opacity: 1;
			}
			
			/* Star Rating Styles */
			.star-rating-container {
				display: inline-flex;
				align-items: center;
				gap: 4px;
			}
			
			.star-rating-star {
				cursor: pointer;
				transition: transform 0.1s ease, color 0.2s ease;
				user-select: none;
			}
			
			.star-rating-star:hover {
				transform: scale(1.2);
			}
			
			.star-rating-star:active {
				transform: scale(0.95);
			}
			
			/* Hide query/search field in gallery views only - be very specific to avoid affecting command palette */
			.gallery-view .view-query-input,
			.gallery-view .view-query,
			.gallery-view .query-input,
			[data-view-type="gallery"] .view-query-input,
			[data-view-type="gallery"] .view-query,
			[data-view-type="gallery"] .query-input {
				display: none !important;
			}
		`);
		
		// Customize gallery card rendering
		this.views.afterRenderGalleryCard(null, ({ record, view, element, viewContext }) => {
			try {
				let fullRecord = record;
				const recordGuid = record.guid;
				
				// Get full record if needed
				if (typeof record.getName !== 'function' && recordGuid) {
					if (record.plugin && typeof record.plugin.getRecord === 'function') {
						fullRecord = record.plugin.getRecord(recordGuid);
					}
					if ((!fullRecord || typeof fullRecord.getName !== 'function') && typeof viewContext.getRecord === 'function') {
						fullRecord = viewContext.getRecord(recordGuid);
					}
					
					// Fallback: extract data from record.row
					if ((!fullRecord || typeof fullRecord.getName !== 'function') && record.row) {
						const row = record.row;
						
						const extractString = (val) => {
							if (val == null) return null;
							if (typeof val === 'string') return val;
							if (Array.isArray(val)) {
								if (val.length >= 2) {
									const second = val[1];
									if (typeof second === 'string') return second;
									if (second?.value) return second.value;
									if (second?.label) return second.label;
								}
								const fieldTypes = ['text', 'choice', 'number', 'datetime', 'banner', 'file'];
								for (const item of val) {
									if (typeof item === 'string' && !fieldTypes.includes(item.toLowerCase())) return item;
									if (item?.value) return item.value;
									if (item?.label) return item.label;
								}
								return val.length > 0 ? String(val[0]) : null;
							}
							if (val?.value) return val.value;
							if (val?.label) return val.label;
							return String(val);
						};
						
						fullRecord = {
							getName: () => {
								let title = null;
								if (row.kv?.title !== undefined) title = extractString(row.kv.title);
								else if (row.kv?.$title !== undefined && row.kv.$title !== 'text') title = extractString(row.kv.$title);
								else if (row.title !== undefined) title = extractString(row.title);
								else if (row.Title !== undefined) title = extractString(row.Title);
								else if (row.name !== undefined) title = extractString(row.name);
								
								if (title) return title;
								const titleEl = element.querySelector('.gallery-view-card-title, [data-title]');
								return titleEl?.textContent?.trim() || titleEl?.getAttribute('data-title') || 'Untitled';
							},
							prop: (name) => {
								const propName = name.toLowerCase();
								let propValue = null;
								
								// Handle banner/cover fields
								if (propName === 'cover' || name === 'Cover') {
									const possibleKeys = [propName, `$${propName}`, name, `$${name}`, 'Cover', '$Cover'];
									for (const key of possibleKeys) {
										if (row.kv?.[key] !== undefined) {
											const val = row.kv[key];
											if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
												if (val.imgUrl || val.imgData || val.guid || val.file) {
													propValue = val;
													break;
												}
											} else if (Array.isArray(val) && val.length >= 2) {
												const second = val[1];
												if (typeof second === 'object' && second !== null && (second.imgUrl || second.imgData || second.guid || second.file)) {
													propValue = second;
													break;
												}
											}
										}
									}
									if (propValue) {
										return {
											file: () => propValue,
											value: propValue,
											choice: () => null,
											number: () => null,
											text: () => null
										};
									}
								}
								
								// Try various key formats
								const keys = [propName, `$${propName}`, name, `$${name}`];
								for (const key of keys) {
									if (row.kv?.[key] !== undefined) {
										const val = row.kv[key];
										if (val !== 'choice' && val !== 'text' && val !== 'number' && val !== 'datetime' && val !== 'banner') {
											propValue = val;
											break;
										}
									}
								}
								if (!propValue && row[propName] !== undefined && propName !== 'type' && propName !== 'guid') {
									propValue = row[propName];
								}
								
								if (propValue !== null && propValue !== undefined) {
									return {
										choice: () => {
											if (Array.isArray(propValue)) {
												if (propValue.length === 0) return null;
												if (propValue.length >= 2) {
													const second = propValue[1];
													if (typeof second === 'string') return second;
													return second?.id || second?.choice || second?.value || String(second);
												}
												const first = propValue[0];
												if (typeof first === 'string' && first !== 'choice') return first;
												return first?.id || first?.choice || first?.value || String(first);
											}
											if (typeof propValue === 'string') return propValue;
											return propValue?.id || propValue?.choice || propValue?.value || propValue;
										},
										number: () => {
											let numValue = Array.isArray(propValue) ? propValue[0] : propValue;
											if (typeof numValue === 'number') return numValue;
											if (typeof numValue === 'string') {
												const num = parseFloat(numValue);
												return isNaN(num) ? null : num;
											}
											if (numValue?.value !== undefined) {
												const num = parseFloat(numValue.value);
												return isNaN(num) ? null : num;
											}
											return null;
										},
										value: propValue,
										file: () => (typeof propValue === 'object' && propValue !== null ? propValue : null)
									};
								}
								return null;
							},
							guid: recordGuid
						};
					} else if (!fullRecord || typeof fullRecord.getName !== 'function') {
						fullRecord = {
							getName: () => {
								const titleEl = element.querySelector('.gallery-view-card-title, [data-title]');
								return titleEl?.textContent?.trim() || titleEl?.getAttribute('data-title') || 'Untitled';
							},
							prop: () => null,
							guid: recordGuid
						};
					}
				}
				
				element.classList.add("media-gallery-card");
				
				// Get record data
				const title = fullRecord.getName();
				const type = fullRecord.prop("type") || fullRecord.prop("Type");
				const status = fullRecord.prop("status") || fullRecord.prop("Status");
				const rating = fullRecord.prop("rating") || fullRecord.prop("Rating");
				const cover = fullRecord.prop("cover") || fullRecord.prop("Cover");
				
				const typeValue = type?.choice() || null;
				const statusValue = status?.choice() || null;
				const ratingValue = rating?.number() || null;
				const titleString = typeof title === 'string' ? title : (Array.isArray(title) ? title[0] : String(title || 'Untitled'));
				
				// Get cover image
				let coverHtml = '<div class="media-card-cover-placeholder">📚</div>';
				if (cover) {
					let coverValue = cover.file?.() || cover.value || (cover.file && typeof cover.file !== 'function' ? cover.file : null);
					let actualCoverObject = coverValue;
					
					if (Array.isArray(coverValue)) {
						if (coverValue.length >= 2 && typeof coverValue[1] === 'object') {
							actualCoverObject = coverValue[1];
						} else if (coverValue.length >= 1 && typeof coverValue[0] === 'object') {
							actualCoverObject = coverValue[0];
						}
					}
					
					if (actualCoverObject && typeof actualCoverObject === 'object') {
						if (actualCoverObject.imgUrl) {
							coverHtml = `<img src="${actualCoverObject.imgUrl}" alt="${this.ui.htmlEscape(titleString)}" />`;
						} else if (actualCoverObject.imgData) {
							coverHtml = `<img src="data:image;base64,${actualCoverObject.imgData}" alt="${this.ui.htmlEscape(titleString)}" />`;
						} else if (actualCoverObject.guid) {
							coverHtml = `<img src="#guid:${actualCoverObject.guid}" alt="${this.ui.htmlEscape(titleString)}" />`;
						}
					} else if (typeof coverValue === 'string' && coverValue.startsWith('http')) {
						coverHtml = `<img src="${coverValue}" alt="${this.ui.htmlEscape(titleString)}" />`;
					}
				}
				
				// Build type badge
				let typeBadge = '';
				if (typeValue) {
					const typeLabels = {
						'book': '📖 Book',
						'movie': '🎬 Movie',
						'tv': '📺 TV Show'
					};
					const typeLabel = typeLabels[typeValue] || typeValue;
					typeBadge = `<span class="media-card-type-badge">${typeLabel}</span>`;
				}
				
				// Build status badge
				let statusBadge = '';
				if (statusValue) {
					const statusLabels = {
						'want-to': 'Want to',
						'in-progress': 'In Progress',
						'completed': 'Completed'
					};
					// Use statusValue directly as class (it's already in the right format: 'want-to', 'in-progress', 'completed')
					const statusClass = statusValue;
					const statusLabel = statusLabels[statusValue] || statusValue;
					statusBadge = `<span class="media-card-status-badge ${statusClass}">${statusLabel}</span>`;
				}
				
				// Build rating stars
				let ratingHtml = '';
				if (ratingValue !== null && ratingValue > 0) {
					const fullStars = Math.floor(ratingValue);
					const hasHalfStar = ratingValue % 1 >= 0.5;
					ratingHtml = '<div class="media-card-rating">';
					for (let i = 0; i < 5; i++) {
						if (i < fullStars) {
							ratingHtml += '<span class="media-card-rating-star">★</span>';
						} else if (i === fullStars && hasHalfStar) {
							ratingHtml += '<span class="media-card-rating-star">☆</span>';
						} else {
							ratingHtml += '<span class="media-card-rating-star empty">☆</span>';
						}
					}
					ratingHtml += '</div>';
				}
				
				// Rebuild the card with custom HTML
				element.innerHTML = `
					<div class="media-card-cover">
						${coverHtml}
					</div>
					<div class="media-card-overlay"></div>
					<div class="media-card-content">
						<h3 class="media-card-title">${this.ui.htmlEscape(titleString)}</h3>
						<div class="media-card-meta">
							${typeBadge}
							${statusBadge}
							${ratingHtml}
						</div>
					</div>
				`;
				
				// Make card clickable
				element.style.cursor = 'pointer';
				element.addEventListener('click', (e) => {
					e.preventDefault();
					const guid = fullRecord.guid || record.guid || recordGuid;
					if (guid && typeof viewContext.openRecordInOtherPanel === 'function') {
						viewContext.openRecordInOtherPanel(guid);
					}
				});
			} catch (error) {
				console.error('[Media Tracker] Error rendering gallery card:', error);
			}
		});
		
		// Filter table views by type
		const processedRows = new WeakSet();
		
		this.views.afterRenderTableCell("movies", ({ record, view, node, viewContext, prop }) => {
			// Only check on the title field (first column) to avoid multiple checks
			if (prop.name.toLowerCase() !== 'title') return;
			
			const row = node.closest('tr, .table-row, [role="row"]');
			if (!row || processedRows.has(row)) return;
			processedRows.add(row);
			
			const typeProp = record.prop("type");
			const typeValue = typeProp ? typeProp.choice() : null;
			if (typeValue !== 'movie') {
				row.style.display = 'none';
			}
		});
		
		this.views.afterRenderTableCell("tv-shows", ({ record, view, node, viewContext, prop }) => {
			if (prop.name.toLowerCase() !== 'title') return;
			
			const row = node.closest('tr, .table-row, [role="row"]');
			if (!row || processedRows.has(row)) return;
			processedRows.add(row);
			
			const typeProp = record.prop("type");
			const typeValue = typeProp ? typeProp.choice() : null;
			if (typeValue !== 'tv') {
				row.style.display = 'none';
			}
		});
		
		this.views.afterRenderTableCell("books", ({ record, view, node, viewContext, prop }) => {
			if (prop.name.toLowerCase() !== 'title') return;
			
			const row = node.closest('tr, .table-row, [role="row"]');
			if (!row || processedRows.has(row)) return;
			processedRows.add(row);
			
			const typeProp = record.prop("type");
			const typeValue = typeProp ? typeProp.choice() : null;
			if (typeValue !== 'book') {
				row.style.display = 'none';
			}
		});
		
		// Star rating UI for Rating field - interactive clickable stars
		this.properties.render("rating", ({ record, prop, view }) => {
			if (view && view.name === "Gallery") {
				return null; // Already handled in gallery card
			}
			
			const currentRating = prop.number();
			const node = this.ui.$html("<div class='star-rating-container'></div>");
			node.style.display = "inline-flex";
			node.style.alignItems = "center";
			node.style.gap = "4px";
			node.style.cursor = "pointer";
			
			// Create 5 clickable stars
			for (let i = 1; i <= 5; i++) {
				const star = document.createElement('span');
				star.className = 'star-rating-star';
				star.setAttribute('data-rating', i.toString());
				star.style.fontSize = "18px";
				star.style.transition = "color 0.2s ease";
				star.style.userSelect = "none";
				
				// Set initial state
				if (currentRating !== null && i <= currentRating) {
					star.textContent = '★';
					star.style.color = 'var(--enum-orange-bg)';
				} else {
					star.textContent = '☆';
					star.style.color = 'var(--border-default)';
				}
				
				// Hover effect
				star.addEventListener('mouseenter', () => {
					for (let j = 1; j <= 5; j++) {
						const s = node.querySelector(`[data-rating="${j}"]`);
						if (s) {
							if (j <= i) {
								s.textContent = '★';
								s.style.color = 'var(--enum-orange-bg)';
							} else {
								s.textContent = '☆';
								s.style.color = 'var(--border-default)';
							}
						}
					}
				});
				
				// Click to set rating
				star.addEventListener('click', (e) => {
					e.stopPropagation();
					const newRating = parseInt(star.getAttribute('data-rating'));
					prop.set(newRating);
					
					// Update all stars
					for (let j = 1; j <= 5; j++) {
						const s = node.querySelector(`[data-rating="${j}"]`);
						if (s) {
							if (j <= newRating) {
								s.textContent = '★';
								s.style.color = 'var(--enum-orange-bg)';
							} else {
								s.textContent = '☆';
								s.style.color = 'var(--border-default)';
							}
						}
					}
				});
				
				node.appendChild(star);
			}
			
			// Reset on mouse leave
			node.addEventListener('mouseleave', () => {
				const rating = prop.number();
				for (let i = 1; i <= 5; i++) {
					const s = node.querySelector(`[data-rating="${i}"]`);
					if (s) {
						if (rating !== null && i <= rating) {
							s.textContent = '★';
							s.style.color = 'var(--enum-orange-bg)';
						} else {
							s.textContent = '☆';
							s.style.color = 'var(--border-default)';
						}
					}
				}
			});
			
			return node;
		});
		
		// ============================================
		// CUSTOM VIEWS
		// ============================================
		
		// Bookshelf View
		this.views.register("Bookshelf", (viewContext) => {
			const element = viewContext.getElement();
			let records = [];
			let container = null;
			
			const renderBookshelf = () => {
				if (!container) return;
				
				// Filter to only books
				const books = records.filter(record => {
					const type = record.prop("type")?.choice();
					return type === 'book';
				});
				
				if (books.length === 0) {
					container.innerHTML = '<div class="bookshelf-empty">No books yet. Start adding books to your collection!</div>';
					return;
				}
				
				// Group books by status
				const grouped = {
					'want-to': [],
					'in-progress': [],
					'completed': []
				};
				
				books.forEach(record => {
					const status = record.prop("status")?.choice() || 'want-to';
					if (grouped[status]) {
						grouped[status].push(record);
					}
				});
				
				container.innerHTML = '';
				
				const statusLabels = {
					'want-to': 'Want to Read',
					'in-progress': 'Reading',
					'completed': 'Completed'
				};
				
				// Render by status
				['want-to', 'in-progress', 'completed'].forEach(status => {
					const statusRecords = grouped[status];
					if (statusRecords.length === 0) return;
					
					const statusSection = document.createElement('div');
					statusSection.className = 'bookshelf-status-section';
					statusSection.innerHTML = `<h2 class="bookshelf-status-title">${statusLabels[status]}</h2>`;
					
					const shelf = document.createElement('div');
					shelf.className = 'bookshelf-shelf';
					
					statusRecords.forEach((record, index) => {
						const item = document.createElement('div');
						item.className = 'bookshelf-item';
						item.setAttribute('data-guid', record.guid);
						
						const title = record.getName();
						const author = record.prop("author")?.text();
						const cover = record.prop("cover");
						const rating = record.prop("rating")?.number();
						
						// Generate a color based on title hash for variety
						const colors = [
							'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
							'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
							'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
							'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
							'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
							'linear-gradient(135deg, #30cfd0 0%, #330867 100%)',
							'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
							'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)'
						];
						const colorIndex = title.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0) % colors.length;
						const spineColor = colors[colorIndex];
						
						let coverHtml = '';
						if (cover) {
							const coverValue = cover.file?.() || cover.value;
							const coverObj = Array.isArray(coverValue) ? coverValue[1] : coverValue;
							if (coverObj?.imgUrl) {
								coverHtml = `<img src="${this.ui.htmlEscape(coverObj.imgUrl)}" alt="${this.ui.htmlEscape(title)}" />`;
							}
						}
						
						// Traditional bookshelf view - clean covers with readable info
						item.innerHTML = `
							<div class="bookshelf-book-wrapper">
								<div class="bookshelf-book-cover-wrapper">
									${coverHtml ? `
										<div class="bookshelf-book-cover-image">${coverHtml}</div>
									` : `
										<div class="bookshelf-book-cover-placeholder" style="background: ${spineColor};">
											<div class="bookshelf-book-placeholder-text">
												<div class="bookshelf-placeholder-title">${this.ui.htmlEscape(title.substring(0, 20))}${title.length > 20 ? '...' : ''}</div>
											</div>
										</div>
									`}
									${rating ? `<div class="bookshelf-book-rating-badge">${'★'.repeat(Math.floor(rating))}</div>` : ''}
								</div>
								<div class="bookshelf-book-info">
									<div class="bookshelf-book-title">${this.ui.htmlEscape(title)}</div>
									${author ? `<div class="bookshelf-book-author">${this.ui.htmlEscape(author)}</div>` : ''}
								</div>
							</div>
						`;
						
						item.addEventListener('click', () => {
							viewContext.openRecordInOtherPanel(record.guid);
						});
						
						shelf.appendChild(item);
					});
					
					statusSection.appendChild(shelf);
					container.appendChild(statusSection);
				});
			};
			
			return {
				onLoad: () => {
					viewContext.makeWideLayout();
					element.style.padding = '20px';
					container = document.createElement('div');
					container.className = 'bookshelf-container';
					element.appendChild(container);
					
					this.ui.injectCSS(`
						.bookshelf-container {
							max-width: 1600px;
							margin: 0 auto;
						}
						.bookshelf-empty {
							text-align: center;
							padding: 80px 20px;
							color: var(--text-muted);
							font-size: 18px;
						}
						.bookshelf-status-section {
							margin-bottom: 60px;
						}
						.bookshelf-status-title {
							font-size: 24px;
							font-weight: 700;
							margin-bottom: 24px;
							color: var(--text-default);
							padding-bottom: 12px;
							border-bottom: 2px solid var(--border-default);
						}
						.bookshelf-shelf {
							display: grid;
							grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
							gap: 28px;
							padding: 40px 32px 60px;
							background: 
								radial-gradient(ellipse at top, rgba(139, 69, 19, 0.08) 0%, transparent 50%),
								linear-gradient(to bottom, 
									rgba(139, 69, 19, 0.04) 0%, 
									transparent 50%,
									rgba(139, 69, 19, 0.06) 100%);
							border-radius: 16px;
							position: relative;
							min-height: 350px;
						}
						.bookshelf-shelf::before {
							content: '';
							position: absolute;
							bottom: 0;
							left: 0;
							right: 0;
							height: 20px;
							background: 
								linear-gradient(to bottom, 
									rgba(139, 69, 19, 0.3) 0%, 
									rgba(101, 67, 33, 0.45) 30%,
									rgba(139, 69, 19, 0.55) 60%,
									rgba(101, 67, 33, 0.6) 100%);
							border-radius: 0 0 16px 16px;
							box-shadow: 
								inset 0 3px 8px rgba(0,0,0,0.25),
								0 4px 12px rgba(139, 69, 19, 0.4),
								inset 0 -2px 4px rgba(255,255,255,0.1);
						}
						.bookshelf-shelf::after {
							content: '';
							position: absolute;
							bottom: 20px;
							left: 0;
							right: 0;
							height: 3px;
							background: rgba(139, 69, 19, 0.7);
							box-shadow: 
								0 2px 4px rgba(0,0,0,0.4),
								inset 0 1px 2px rgba(255,255,255,0.2);
						}
						.bookshelf-item {
							cursor: pointer;
							transition: all 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
							position: relative;
						}
						.bookshelf-item:hover {
							transform: translateY(-12px) scale(1.03);
							z-index: 10;
						}
						.bookshelf-book-wrapper {
							display: flex;
							flex-direction: column;
							gap: 14px;
							align-items: center;
						}
						.bookshelf-book-cover-wrapper {
							position: relative;
							width: 100%;
							aspect-ratio: 2/3;
							border-radius: 8px;
							overflow: hidden;
							box-shadow: 
								0 6px 20px rgba(0,0,0,0.2),
								0 2px 8px rgba(0,0,0,0.15),
								inset 0 1px 0 rgba(255,255,255,0.15),
								inset 0 -1px 0 rgba(0,0,0,0.1);
							transition: all 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
							background: var(--bg-hover);
							border: 2px solid rgba(0,0,0,0.08);
						}
						.bookshelf-item:hover .bookshelf-book-cover-wrapper {
							box-shadow: 
								0 16px 40px rgba(0,0,0,0.3),
								0 6px 16px rgba(0,0,0,0.2),
								inset 0 2px 0 rgba(255,255,255,0.25),
								inset 0 -2px 0 rgba(0,0,0,0.15);
							border-color: rgba(0,0,0,0.15);
						}
						.bookshelf-book-cover-image {
							width: 100%;
							height: 100%;
						}
						.bookshelf-book-cover-image img {
							width: 100%;
							height: 100%;
							object-fit: cover;
							transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
						}
						.bookshelf-item:hover .bookshelf-book-cover-image img {
							transform: scale(1.08);
						}
						.bookshelf-book-cover-placeholder {
							width: 100%;
							height: 100%;
							display: flex;
							align-items: center;
							justify-content: center;
							padding: 24px;
							position: relative;
							overflow: hidden;
						}
						.bookshelf-book-cover-placeholder::before {
							content: '';
							position: absolute;
							top: -50%;
							left: -50%;
							width: 200%;
							height: 200%;
							background: 
								repeating-linear-gradient(
									45deg,
									transparent,
									transparent 12px,
									rgba(0,0,0,0.08) 12px,
									rgba(0,0,0,0.08) 24px
								);
							opacity: 0.4;
							animation: bookshelf-shimmer 3s linear infinite;
						}
						@keyframes bookshelf-shimmer {
							0% { transform: translate(0, 0); }
							100% { transform: translate(24px, 24px); }
						}
						.bookshelf-book-placeholder-text {
							width: 100%;
							text-align: center;
							position: relative;
							z-index: 1;
						}
						.bookshelf-placeholder-title {
							font-size: 14px;
							font-weight: 800;
							color: rgba(255,255,255,0.98);
							line-height: 1.5;
							text-shadow: 
								0 2px 6px rgba(0,0,0,0.6),
								0 1px 2px rgba(0,0,0,0.4);
							word-break: break-word;
							display: -webkit-box;
							-webkit-line-clamp: 4;
							-webkit-box-orient: vertical;
							overflow: hidden;
							padding: 10px;
							letter-spacing: 0.02em;
						}
						.bookshelf-book-rating-badge {
							position: absolute;
							top: 10px;
							right: 10px;
							background: rgba(0,0,0,0.9);
							color: var(--enum-orange-bg);
							padding: 5px 10px;
							border-radius: 14px;
							font-size: 12px;
							font-weight: 700;
							backdrop-filter: blur(10px);
							line-height: 1.3;
							box-shadow: 
								0 3px 8px rgba(0,0,0,0.4),
								inset 0 1px 0 rgba(255,255,255,0.1);
							z-index: 3;
							border: 1px solid rgba(255,255,255,0.1);
						}
						.bookshelf-book-info {
							width: 100%;
							text-align: center;
							display: flex;
							flex-direction: column;
							gap: 6px;
							padding: 0 6px;
						}
						.bookshelf-book-title {
							font-size: 15px;
							font-weight: 700;
							color: var(--text-default);
							line-height: 1.4;
							display: -webkit-box;
							-webkit-line-clamp: 2;
							-webkit-box-orient: vertical;
							overflow: hidden;
							text-overflow: ellipsis;
							margin: 0;
							letter-spacing: -0.01em;
						}
						.bookshelf-book-author {
							font-size: 13px;
							color: var(--text-muted);
							line-height: 1.4;
							display: -webkit-box;
							-webkit-line-clamp: 1;
							-webkit-box-orient: vertical;
							overflow: hidden;
							text-overflow: ellipsis;
							margin: 0;
						}
					`);
				},
				onRefresh: ({ records: newRecords }) => {
					records = newRecords;
					renderBookshelf();
				},
				onPanelResize: () => {},
				onDestroy: () => {
					records = [];
					container = null;
				},
				onFocus: () => {},
				onBlur: () => {},
				onKeyboardNavigation: () => {}
			};
		});
		
		// Timeline View
		this.views.register("Timeline", (viewContext) => {
			const element = viewContext.getElement();
			let records = [];
			let container = null;
			
			const renderTimeline = () => {
				if (!container) return;
				
				// Filter to only completed items with dates
				const completedRecords = records.filter(record => {
					const status = record.prop("status")?.choice();
					const dateCompleted = record.prop("date_completed")?.date();
					return status === 'completed' && dateCompleted;
				});
				
				// Sort by date completed
				completedRecords.sort((a, b) => {
					const dateA = a.prop("date_completed")?.date();
					const dateB = b.prop("date_completed")?.date();
					if (!dateA) return 1;
					if (!dateB) return -1;
					return dateB.getTime() - dateA.getTime();
				});
				
				// Group by year/month
				const grouped = {};
				completedRecords.forEach(record => {
					const date = record.prop("date_completed")?.date();
					if (!date) return;
					
					const year = date.getFullYear();
					const month = date.getMonth();
					const key = `${year}-${month}`;
					
					if (!grouped[key]) {
						grouped[key] = {
							year,
							month,
							records: []
						};
					}
					grouped[key].records.push(record);
				});
				
				container.innerHTML = '';
				
				if (completedRecords.length === 0) {
					container.innerHTML = '<div class="timeline-empty">No completed items yet. Start tracking your media!</div>';
					return;
				}
				
				const timeline = document.createElement('div');
				timeline.className = 'timeline';
				
				const sortedKeys = Object.keys(grouped).sort((a, b) => {
					const [yearA, monthA] = a.split('-').map(Number);
					const [yearB, monthB] = b.split('-').map(Number);
					if (yearA !== yearB) return yearB - yearA;
					return monthB - monthA;
				});
				
				sortedKeys.forEach(key => {
					const group = grouped[key];
					const monthName = new Date(group.year, group.month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
					
					const monthSection = document.createElement('div');
					monthSection.className = 'timeline-month';
					monthSection.innerHTML = `<h2 class="timeline-month-title">${monthName}</h2>`;
					
					const itemsContainer = document.createElement('div');
					itemsContainer.className = 'timeline-items';
					
					group.records.forEach(record => {
						const item = document.createElement('div');
						item.className = 'timeline-item';
						item.setAttribute('data-guid', record.guid);
						
						const type = record.prop("type")?.choice() || 'book';
						const title = record.getName();
						const cover = record.prop("cover");
						const rating = record.prop("rating")?.number();
						const date = record.prop("date_completed")?.date();
						
						// Format date prominently
						let dateStr = '';
						let dateDay = '';
						let dateMonth = '';
						if (date) {
							dateDay = date.getDate().toString();
							dateMonth = date.toLocaleDateString('en-US', { month: 'short' });
							dateStr = `${dateDay} ${dateMonth}`;
						}
						
						let coverHtml = '';
						if (cover) {
							const coverValue = cover.file?.() || cover.value;
							const coverObj = Array.isArray(coverValue) ? coverValue[1] : coverValue;
							if (coverObj?.imgUrl) {
								coverHtml = `<img src="${this.ui.htmlEscape(coverObj.imgUrl)}" alt="${this.ui.htmlEscape(title)}" />`;
							}
						}
						
						const typeIcon = type === 'book' ? '📖' : type === 'movie' ? '🎬' : '📺';
						
						item.innerHTML = `
							<div class="timeline-item-content timeline-item-${type}">
								<div class="timeline-item-date-column">
									${date ? `
										<div class="timeline-item-date-day">${dateDay}</div>
										<div class="timeline-item-date-month">${dateMonth}</div>
									` : ''}
								</div>
								<div class="timeline-item-main">
									<div class="timeline-item-cover">
										${coverHtml || `<div class="timeline-item-placeholder">${typeIcon}</div>`}
									</div>
									<div class="timeline-item-info">
										<div class="timeline-item-title">${this.ui.htmlEscape(title)}</div>
										${rating ? `<div class="timeline-item-rating">${'★'.repeat(Math.floor(rating))}</div>` : ''}
									</div>
								</div>
							</div>
						`;
						
						item.addEventListener('click', () => {
							viewContext.openRecordInOtherPanel(record.guid);
						});
						
						itemsContainer.appendChild(item);
					});
					
					monthSection.appendChild(itemsContainer);
					timeline.appendChild(monthSection);
				});
				
				container.appendChild(timeline);
			};
			
			return {
				onLoad: () => {
					viewContext.makeWideLayout();
					element.style.padding = '20px';
					container = document.createElement('div');
					container.className = 'timeline-container';
					element.appendChild(container);
					
					this.ui.injectCSS(`
						.timeline-container {
							max-width: 1000px;
							margin: 0 auto;
						}
						.timeline-empty {
							text-align: center;
							padding: 80px 20px;
							color: var(--text-muted);
							font-size: 18px;
						}
						.timeline {
							position: relative;
							padding-left: 80px;
						}
						.timeline::before {
							content: '';
							position: absolute;
							left: 30px;
							top: 0;
							bottom: 0;
							width: 2px;
							background: var(--border-default);
							border-radius: 1px;
						}
						.timeline-month {
							margin-bottom: 48px;
							position: relative;
						}
						.timeline-month-title {
							font-size: 20px;
							font-weight: 700;
							margin-bottom: 24px;
							color: var(--text-default);
							position: relative;
							padding-left: 20px;
						}
						.timeline-month-title::before {
							content: '';
							position: absolute;
							left: -38px;
							top: 50%;
							transform: translateY(-50%);
							width: 12px;
							height: 12px;
							border-radius: 50%;
							background: var(--enum-blue-bg);
							border: 3px solid var(--bg-default);
							box-shadow: 0 0 0 2px var(--enum-blue-bg);
							z-index: 2;
						}
						.timeline-items {
							display: flex;
							flex-direction: column;
							gap: 12px;
						}
						.timeline-item {
							cursor: pointer;
							transition: transform 0.2s ease;
						}
						.timeline-item:hover {
							transform: translateX(4px);
						}
						.timeline-item-content {
							display: flex;
							gap: 20px;
							align-items: center;
							padding: 16px;
							background: var(--bg-default);
							border-radius: 8px;
							border: 1px solid var(--border-default);
							transition: all 0.2s ease;
						}
						.timeline-item:hover .timeline-item-content {
							background: var(--bg-hover);
							border-color: var(--border-hover);
							box-shadow: 0 2px 8px rgba(0,0,0,0.08);
						}
						.timeline-item-date-column {
							min-width: 60px;
							text-align: right;
							display: flex;
							flex-direction: column;
							align-items: flex-end;
							gap: 2px;
						}
						.timeline-item-date-day {
							font-size: 24px;
							font-weight: 700;
							color: var(--text-default);
							line-height: 1;
						}
						.timeline-item-date-month {
							font-size: 12px;
							font-weight: 600;
							color: var(--text-muted);
							text-transform: uppercase;
							letter-spacing: 0.5px;
						}
						.timeline-item-main {
							flex: 1;
							display: flex;
							gap: 16px;
							align-items: center;
						}
						.timeline-item-cover {
							width: 50px;
							height: 75px;
							flex-shrink: 0;
							border-radius: 4px;
							overflow: hidden;
							box-shadow: 0 2px 6px rgba(0,0,0,0.1);
						}
						.timeline-item-cover img {
							width: 100%;
							height: 100%;
							object-fit: cover;
						}
						.timeline-item-placeholder {
							width: 100%;
							height: 100%;
							background: var(--bg-hover);
							display: flex;
							align-items: center;
							justify-content: center;
							font-size: 24px;
						}
						.timeline-item-info {
							flex: 1;
							display: flex;
							flex-direction: column;
							gap: 6px;
						}
						.timeline-item-title {
							font-size: 16px;
							font-weight: 600;
							color: var(--text-default);
							line-height: 1.3;
						}
						.timeline-item-rating {
							color: var(--enum-orange-bg);
							font-size: 13px;
						}
						.timeline-item-book .timeline-item-cover {
							border-left: 3px solid var(--enum-green-bg);
						}
						.timeline-item-movie .timeline-item-cover {
							border-left: 3px solid var(--enum-blue-bg);
						}
						.timeline-item-tv .timeline-item-cover {
							border-left: 3px solid var(--enum-purple-bg);
						}
					`);
				},
				onRefresh: ({ records: newRecords }) => {
					records = newRecords;
					renderTimeline();
				},
				onPanelResize: () => {},
				onDestroy: () => {
					records = [];
					container = null;
				},
				onFocus: () => {},
				onBlur: () => {},
				onKeyboardNavigation: () => {}
			};
		});
		
		// Stats Dashboard View
		this.views.register("Stats", (viewContext) => {
			const element = viewContext.getElement();
			let records = [];
			let container = null;
			
			const calculateStats = () => {
				const stats = {
					total: records.length,
					byType: { book: 0, movie: 0, tv: 0 },
					byStatus: { 'want-to': 0, 'in-progress': 0, 'completed': 0 },
					byYear: {},
					ratings: [],
					authors: {},
					directors: {},
					creators: {},
					genres: {},
					completedThisYear: 0,
					completedThisMonth: 0
				};
				
				const now = new Date();
				const currentYear = now.getFullYear();
				const currentMonth = now.getMonth();
				
				records.forEach(record => {
					const type = record.prop("type")?.choice();
					const status = record.prop("status")?.choice();
					const year = record.prop("year")?.number();
					const rating = record.prop("rating")?.number();
					const dateCompleted = record.prop("date_completed")?.date();
					
					if (type && stats.byType[type] !== undefined) {
						stats.byType[type]++;
					}
					
					if (status && stats.byStatus[status] !== undefined) {
						stats.byStatus[status]++;
					}
					
					if (year) {
						stats.byYear[year] = (stats.byYear[year] || 0) + 1;
					}
					
					if (rating) {
						stats.ratings.push(rating);
					}
					
					if (dateCompleted && status === 'completed') {
						const completedYear = dateCompleted.getFullYear();
						const completedMonth = dateCompleted.getMonth();
						if (completedYear === currentYear) {
							stats.completedThisYear++;
							if (completedMonth === currentMonth) {
								stats.completedThisMonth++;
							}
						}
					}
					
					// Track creators
					const author = record.prop("author")?.text();
					if (author) {
						stats.authors[author] = (stats.authors[author] || 0) + 1;
					}
					
					const director = record.prop("director")?.text();
					if (director) {
						stats.directors[director] = (stats.directors[director] || 0) + 1;
					}
					
					const creator = record.prop("creators")?.text();
					if (creator) {
						stats.creators[creator] = (stats.creators[creator] || 0) + 1;
					}
					
					const genre = record.prop("genre")?.text();
					if (genre) {
						genre.split(',').forEach(g => {
							const trimmed = g.trim();
							if (trimmed) {
								stats.genres[trimmed] = (stats.genres[trimmed] || 0) + 1;
							}
						});
					}
				});
				
				return stats;
			};
			
			const renderStats = () => {
				if (!container) return;
				
				const stats = calculateStats();
				const avgRating = stats.ratings.length > 0 
					? (stats.ratings.reduce((a, b) => a + b, 0) / stats.ratings.length).toFixed(1)
					: 0;
				
				container.innerHTML = '';
				
				// Main stats grid
				const mainStats = document.createElement('div');
				mainStats.className = 'stats-grid';
				
				mainStats.innerHTML = `
					<div class="stat-card">
						<div class="stat-value">${stats.total}</div>
						<div class="stat-label">Total Items</div>
					</div>
					<div class="stat-card">
						<div class="stat-value">${stats.completedThisYear}</div>
						<div class="stat-label">Completed This Year</div>
					</div>
					<div class="stat-card">
						<div class="stat-value">${stats.completedThisMonth}</div>
						<div class="stat-label">Completed This Month</div>
					</div>
					<div class="stat-card">
						<div class="stat-value">${avgRating}</div>
						<div class="stat-label">Average Rating</div>
					</div>
				`;
				
				container.appendChild(mainStats);
				
				// By Type chart
				const typeSection = document.createElement('div');
				typeSection.className = 'stats-section';
				typeSection.innerHTML = '<h2 class="stats-section-title">By Type</h2>';
				
				const typeChart = document.createElement('div');
				typeChart.className = 'stats-chart';
				
				const typeTotal = stats.byType.book + stats.byType.movie + stats.byType.tv;
				['book', 'movie', 'tv'].forEach(type => {
					const count = stats.byType[type];
					const percentage = typeTotal > 0 ? (count / typeTotal * 100) : 0;
					const typeLabel = type === 'book' ? 'Books' : type === 'movie' ? 'Movies' : 'TV Shows';
					const typeColor = type === 'book' ? 'var(--enum-green-bg)' : 
									  type === 'movie' ? 'var(--enum-blue-bg)' : 
									  'var(--enum-purple-bg)';
					
					const bar = document.createElement('div');
					bar.className = 'stats-bar';
					bar.innerHTML = `
						<div class="stats-bar-label">${typeLabel}</div>
						<div class="stats-bar-container">
							<div class="stats-bar-fill" style="width: ${percentage}%; background: ${typeColor};"></div>
							<span class="stats-bar-value">${count}</span>
						</div>
					`;
					typeChart.appendChild(bar);
				});
				
				typeSection.appendChild(typeChart);
				container.appendChild(typeSection);
				
				// By Status chart
				const statusSection = document.createElement('div');
				statusSection.className = 'stats-section';
				statusSection.innerHTML = '<h2 class="stats-section-title">By Status</h2>';
				
				const statusChart = document.createElement('div');
				statusChart.className = 'stats-chart';
				
				const statusTotal = stats.byStatus['want-to'] + stats.byStatus['in-progress'] + stats.byStatus['completed'];
				['want-to', 'in-progress', 'completed'].forEach(status => {
					const count = stats.byStatus[status];
					const percentage = statusTotal > 0 ? (count / statusTotal * 100) : 0;
					const statusLabel = status === 'want-to' ? 'Want to Read/Watch' : status === 'in-progress' ? 'Reading/Watching' : 'Completed';
					const statusColor = status === 'want-to' ? 'var(--enum-stone-bg)' : 
										status === 'in-progress' ? 'var(--enum-cyan-bg)' : 
										'var(--enum-green-bg)';
					
					const bar = document.createElement('div');
					bar.className = 'stats-bar';
					bar.innerHTML = `
						<div class="stats-bar-label">${statusLabel}</div>
						<div class="stats-bar-container">
							<div class="stats-bar-fill" style="width: ${percentage}%; background: ${statusColor};"></div>
							<span class="stats-bar-value">${count}</span>
						</div>
					`;
					statusChart.appendChild(bar);
				});
				
				statusSection.appendChild(statusChart);
				container.appendChild(statusSection);
				
				// Top creators
				const topCreators = Object.entries(stats.authors)
					.concat(Object.entries(stats.directors))
					.concat(Object.entries(stats.creators))
					.sort((a, b) => b[1] - a[1])
					.slice(0, 10);
				
				if (topCreators.length > 0) {
					const creatorsSection = document.createElement('div');
					creatorsSection.className = 'stats-section';
					creatorsSection.innerHTML = '<h2 class="stats-section-title">Top Creators</h2>';
					
					const creatorsList = document.createElement('div');
					creatorsList.className = 'stats-list';
					
					topCreators.forEach(([name, count]) => {
						const item = document.createElement('div');
						item.className = 'stats-list-item';
						item.innerHTML = `
							<span class="stats-list-name">${this.ui.htmlEscape(name)}</span>
							<span class="stats-list-count">${count}</span>
						`;
						creatorsList.appendChild(item);
					});
					
					creatorsSection.appendChild(creatorsList);
					container.appendChild(creatorsSection);
				}
			};
			
			return {
				onLoad: () => {
					viewContext.makeWideLayout();
					element.style.padding = '20px';
					container = document.createElement('div');
					container.className = 'stats-container';
					element.appendChild(container);
					
					this.ui.injectCSS(`
						.stats-container {
							max-width: 1200px;
							margin: 0 auto;
						}
						.stats-grid {
							display: grid;
							grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
							gap: 16px;
							margin-bottom: 32px;
						}
						.stat-card {
							background: var(--bg-default);
							border: 1px solid var(--border-default);
							border-radius: 8px;
							padding: 20px;
							text-align: center;
							transition: all 0.2s ease;
						}
						.stat-card:hover {
							background: var(--bg-hover);
							border-color: var(--border-hover);
							box-shadow: 0 2px 8px rgba(0,0,0,0.08);
						}
						.stat-value {
							font-size: 32px;
							font-weight: 700;
							color: var(--text-default);
							margin-bottom: 6px;
							line-height: 1;
						}
						.stat-label {
							font-size: 12px;
							color: var(--text-muted);
							text-transform: uppercase;
							letter-spacing: 0.5px;
							font-weight: 500;
						}
						.stats-section {
							margin-bottom: 32px;
						}
						.stats-section-title {
							font-size: 18px;
							font-weight: 600;
							margin-bottom: 16px;
							color: var(--text-default);
						}
						.stats-chart {
							display: flex;
							flex-direction: column;
							gap: 10px;
						}
						.stats-bar {
							display: flex;
							align-items: center;
							gap: 12px;
						}
						.stats-bar-label {
							min-width: 140px;
							font-size: 13px;
							color: var(--text-default);
						}
						.stats-bar-container {
							flex: 1;
							position: relative;
							height: 24px;
							background: var(--bg-hover);
							border-radius: 4px;
							overflow: hidden;
						}
						.stats-bar-fill {
							height: 100%;
							background: var(--enum-blue-bg);
							transition: width 0.5s ease;
							border-radius: 4px;
						}
						.stats-bar-value {
							position: absolute;
							right: 10px;
							top: 50%;
							transform: translateY(-50%);
							font-size: 13px;
							font-weight: 600;
							color: var(--text-default);
						}
						.stats-list {
							display: flex;
							flex-direction: column;
							gap: 6px;
						}
						.stats-list-item {
							display: flex;
							justify-content: space-between;
							align-items: center;
							padding: 10px 14px;
							background: var(--bg-default);
							border: 1px solid var(--border-default);
							border-radius: 6px;
							transition: all 0.2s ease;
						}
						.stats-list-item:hover {
							background: var(--bg-hover);
							border-color: var(--border-hover);
						}
						.stats-list-name {
							font-size: 13px;
							color: var(--text-default);
							font-weight: 500;
						}
						.stats-list-count {
							font-size: 14px;
							font-weight: 600;
							color: var(--enum-blue-bg);
						}
					`);
				},
				onRefresh: ({ records: newRecords }) => {
					records = newRecords;
					renderStats();
				},
				onPanelResize: () => {},
				onDestroy: () => {
					records = [];
					container = null;
				},
				onFocus: () => {},
				onBlur: () => {},
				onKeyboardNavigation: () => {}
			};
		});
		
		// Discovery View
		this.views.register("Discovery", (viewContext) => {
			const element = viewContext.getElement();
			let records = [];
			let container = null;
			
			let currentPick = null;
			let allRecords = [];
			
			const getRandomPick = () => {
				if (allRecords.length === 0) return null;
				const randomIndex = Math.floor(Math.random() * allRecords.length);
				return allRecords[randomIndex];
			};
			
			const renderDiscovery = () => {
				if (!container) return;
				
				// Filter to only "want-to" items (not watched yet)
				allRecords = records.filter(record => {
					const status = record.prop("status")?.choice();
					return status === 'want-to';
				});
				
				container.innerHTML = '';
				
				if (allRecords.length === 0) {
					container.innerHTML = '<div class="discovery-empty">No items in your "Want to Read/Watch" list yet. Add some items you want to discover!</div>';
					return;
				}
				
				// Get a random pick
				currentPick = getRandomPick();
				if (!currentPick) return;
				
				const type = currentPick.prop("type")?.choice() || 'book';
				const title = currentPick.getName();
				const cover = currentPick.prop("cover");
				const rating = currentPick.prop("rating")?.number();
				const description = currentPick.prop("description")?.text();
				const author = currentPick.prop("author")?.text();
				const director = currentPick.prop("director")?.text();
				const creators = currentPick.prop("creators")?.text();
				const year = currentPick.prop("year")?.number();
				const status = currentPick.prop("status")?.choice();
				
				let coverHtml = '';
				if (cover) {
					const coverValue = cover.file?.() || cover.value;
					const coverObj = Array.isArray(coverValue) ? coverValue[1] : coverValue;
					if (coverObj?.imgUrl) {
						coverHtml = `<img src="${this.ui.htmlEscape(coverObj.imgUrl)}" alt="${this.ui.htmlEscape(title)}" />`;
					}
				}
				
				const creator = author || director || creators || '';
				const typeLabel = type === 'book' ? 'Book' : type === 'movie' ? 'Movie' : 'TV Show';
				
				const discoveryCard = document.createElement('div');
				discoveryCard.className = 'discovery-card';
				discoveryCard.innerHTML = `
					<div class="discovery-header">
						<h2 class="discovery-title">Your Random Pick</h2>
						<button class="discovery-shuffle-btn" id="discovery-shuffle">Shuffle</button>
					</div>
					<div class="discovery-content">
						<div class="discovery-cover">
							${coverHtml || `<div class="discovery-placeholder">${type === 'book' ? '📖' : type === 'movie' ? '🎬' : '📺'}</div>`}
						</div>
						<div class="discovery-info">
							<div class="discovery-badges">
								<span class="discovery-type-badge">${typeLabel}</span>
							</div>
							<h1 class="discovery-item-title">${this.ui.htmlEscape(title)}</h1>
							${creator ? `<div class="discovery-creator">by ${this.ui.htmlEscape(creator)}</div>` : ''}
							${year ? `<div class="discovery-year">${year}</div>` : ''}
							${description ? `<p class="discovery-description">${this.ui.htmlEscape(description.substring(0, 200))}${description.length > 200 ? '...' : ''}</p>` : ''}
							<button class="discovery-open-btn" data-guid="${currentPick.guid}">Open Details</button>
						</div>
					</div>
				`;
				
				// Shuffle button
				const shuffleBtn = discoveryCard.querySelector('#discovery-shuffle');
				if (shuffleBtn) {
					shuffleBtn.addEventListener('click', (e) => {
						e.stopPropagation();
						currentPick = getRandomPick();
						renderDiscovery();
					});
				}
				
				// Open button
				const openBtn = discoveryCard.querySelector('.discovery-open-btn');
				if (openBtn) {
					openBtn.addEventListener('click', (e) => {
						e.stopPropagation();
						if (currentPick) {
							viewContext.openRecordInOtherPanel(currentPick.guid);
						}
					});
				}
				
				// Click card to open
				discoveryCard.addEventListener('click', (e) => {
					const target = e.target;
					if (target && target instanceof HTMLElement && target.closest('button')) return;
					if (currentPick) {
						viewContext.openRecordInOtherPanel(currentPick.guid);
					}
				});
				
				container.appendChild(discoveryCard);
			};
			
			return {
				onLoad: () => {
					viewContext.makeWideLayout();
					element.style.padding = '20px';
					container = document.createElement('div');
					container.className = 'discovery-container';
					element.appendChild(container);
					
					this.ui.injectCSS(`
						.discovery-container {
							max-width: 800px;
							margin: 0 auto;
						}
						.discovery-empty {
							text-align: center;
							padding: 80px 20px;
							color: var(--text-muted);
							font-size: 16px;
						}
						.discovery-card {
							background: var(--bg-default);
							border: 1px solid var(--border-default);
							border-radius: 12px;
							overflow: hidden;
							box-shadow: 0 2px 8px rgba(0,0,0,0.08);
							cursor: pointer;
							transition: all 0.2s ease;
						}
						.discovery-card:hover {
							box-shadow: 0 4px 12px rgba(0,0,0,0.12);
							border-color: var(--border-hover);
						}
						.discovery-header {
							display: flex;
							justify-content: space-between;
							align-items: center;
							padding: 20px 24px;
							border-bottom: 1px solid var(--border-default);
						}
						.discovery-title {
							font-size: 20px;
							font-weight: 700;
							color: var(--text-default);
							margin: 0;
						}
						.discovery-shuffle-btn {
							padding: 8px 16px;
							background: var(--bg-hover);
							color: var(--text-default);
							border: 1px solid var(--border-default);
							border-radius: 6px;
							font-size: 13px;
							font-weight: 600;
							cursor: pointer;
							transition: all 0.2s ease;
						}
						.discovery-shuffle-btn:hover {
							background: var(--bg-default);
							border-color: var(--border-hover);
						}
						.discovery-shuffle-btn:active {
							transform: scale(0.98);
						}
						.discovery-content {
							display: grid;
							grid-template-columns: 200px 1fr;
							gap: 24px;
							padding: 24px;
						}
						.discovery-cover {
							position: relative;
							width: 200px;
							height: 300px;
							border-radius: 8px;
							overflow: hidden;
							box-shadow: 0 2px 8px rgba(0,0,0,0.1);
						}
						.discovery-cover img {
							width: 100%;
							height: 100%;
							object-fit: cover;
						}
						.discovery-placeholder {
							width: 100%;
							height: 100%;
							background: var(--bg-hover);
							display: flex;
							align-items: center;
							justify-content: center;
							font-size: 64px;
						}
						.discovery-info {
							display: flex;
							flex-direction: column;
							gap: 12px;
						}
						.discovery-badges {
							display: flex;
							gap: 8px;
							flex-wrap: wrap;
						}
						.discovery-type-badge {
							padding: 4px 12px;
							background: var(--bg-hover);
							color: var(--text-default);
							border: 1px solid var(--border-default);
							border-radius: 12px;
							font-size: 11px;
							font-weight: 600;
							text-transform: uppercase;
							letter-spacing: 0.5px;
						}
						.discovery-item-title {
							font-size: 24px;
							font-weight: 700;
							color: var(--text-default);
							margin: 0;
							line-height: 1.3;
						}
						.discovery-creator {
							font-size: 14px;
							color: var(--text-muted);
							font-weight: 500;
						}
						.discovery-year {
							font-size: 13px;
							color: var(--text-muted);
						}
						.discovery-description {
							font-size: 14px;
							line-height: 1.5;
							color: var(--text-default);
							margin: 0;
						}
						.discovery-open-btn {
							padding: 10px 20px;
							background: var(--bg-hover);
							color: var(--text-default);
							border: 1px solid var(--border-default);
							border-radius: 6px;
							font-size: 14px;
							font-weight: 600;
							cursor: pointer;
							transition: all 0.2s ease;
							width: fit-content;
							margin-top: 4px;
						}
						.discovery-open-btn:hover {
							background: var(--bg-default);
							border-color: var(--border-hover);
						}
					`);
				},
				onRefresh: ({ records: newRecords }) => {
					records = newRecords;
					renderDiscovery();
				},
				onPanelResize: () => {},
				onDestroy: () => {
					records = [];
					container = null;
				},
				onFocus: () => {},
				onBlur: () => {},
				onKeyboardNavigation: () => {}
			};
		});
		
		// Search Media button
		this.addCollectionNavigationButton({
			label: "Search Media",
			icon: "ti-search",
			tooltip: "Search and auto-populate media information",
			onlyWhenExpanded: false,
			onClick: async (params) => {
				const record = params.record;
				const panel = params.panel;
				if (!record) {
					this.ui.addToaster({
						title: "No record",
						message: "Please open a record first",
						dismissible: true,
						autoDestroyTime: 3000
					});
					return;
				}
				
				const title = record.prop("title");
				const titleValue = title ? title.text() : null;
				
				if (!titleValue || titleValue.trim() === '') {
					this.ui.addToaster({
						title: "No title",
						message: "Please enter a title first",
						dismissible: true,
						autoDestroyTime: 3000
					});
					return;
				}
				
				const type = record.prop("type");
				const typeValue = type ? type.choice() : null;
				
				if (!typeValue || (typeValue !== 'book' && typeValue !== 'movie' && typeValue !== 'tv')) {
					this.ui.addToaster({
						title: "No type",
						message: "Please select a type (Book, Movie, or TV Show) first",
						dismissible: true,
						autoDestroyTime: 3000
					});
					return;
				}
				
				const year = record.prop("year") ? record.prop("year").number() : null;
				
				// Show loading
				this.ui.addToaster({
					title: "Searching",
					message: `Searching for ${titleValue}...`,
					dismissible: false,
					autoDestroyTime: 2000
				});
				
				try {
					let data = null;
					
					if (typeValue === 'book') {
						data = await this.searchOpenLibrary(titleValue, year);
					} else if (typeValue === 'tv') {
						// For TV shows, try TMDb first (better data), fallback to OMDB
						const config = this.getConfiguration();
						const tmdbKey = config.custom?.tmdb_api_key;
						
						if (tmdbKey && tmdbKey.trim() !== '') {
							try {
								data = await this.searchTMDB(titleValue, year, 'tv');
								// If TMDb doesn't have it, fallback to OMDB
								if (!data) {
									data = await this.searchOMDB(titleValue, year, typeValue);
								}
							} catch (tmdbError) {
								console.error('[Media Tracker] TMDb search failed, using OMDB:', tmdbError);
								data = await this.searchOMDB(titleValue, year, typeValue);
							}
						} else {
							// No TMDb key, use OMDB
							data = await this.searchOMDB(titleValue, year, typeValue);
						}
					} else {
						// Movies - use OMDB
						data = await this.searchOMDB(titleValue, year, typeValue);
					}
					
					if (data) {
						// Populate fields
						if (data.title && record.prop("title")) record.prop("title").set(data.title);
						if (data.year !== null && data.year !== undefined && record.prop("year")) record.prop("year").set(data.year);
						if (data.description && record.prop("description")) record.prop("description").set(data.description);
						
						// Cover image - set automatically
						if (data.cover && record.prop("cover")) {
							// Set banner field with image URL
							record.prop("cover").set({
								imgUrl: data.cover,
								guid: null,
								imgData: null,
								imgClass: null,
								error: null
							});
						}
						
						// Type-specific fields
						if (typeValue === 'book' && data.author !== undefined) {
							if (data.author && record.prop("author")) record.prop("author").set(data.author);
							if (data.pages !== null && data.pages !== undefined && record.prop("pages")) record.prop("pages").set(data.pages);
							if (data.isbn && record.prop("isbn")) record.prop("isbn").set(data.isbn);
							if (data.publisher && record.prop("publisher")) record.prop("publisher").set(data.publisher);
							if (data.language && record.prop("language")) record.prop("language").set(data.language);
							if (data.genre && record.prop("genre")) record.prop("genre").set(data.genre);
						} else if (typeValue === 'movie' && data.director !== undefined) {
							if (data.director && record.prop("director")) record.prop("director").set(data.director);
							if (data.runtime && record.prop("runtime")) {
								const runtimeNum = parseInt(String(data.runtime));
								if (!isNaN(runtimeNum)) record.prop("runtime").set(runtimeNum);
							}
							if (data.writers && record.prop("writers")) record.prop("writers").set(data.writers);
							if (data.actors && record.prop("actors")) record.prop("actors").set(data.actors);
							if (data.genre && record.prop("genre")) record.prop("genre").set(data.genre);
							if (data.language && record.prop("language")) record.prop("language").set(data.language);
						} else if (typeValue === 'tv' && data.network !== undefined) {
							if (data.network && record.prop("network")) record.prop("network").set(data.network);
							// TMDb provides seasons/episodes, OMDB doesn't
							if (data.seasons !== null && data.seasons !== undefined && record.prop("seasons")) record.prop("seasons").set(data.seasons);
							if (data.episodes !== null && data.episodes !== undefined && record.prop("episodes")) record.prop("episodes").set(data.episodes);
							// TMDb provides creators, OMDB doesn't
							if (data.creators && record.prop("creators")) record.prop("creators").set(data.creators);
							if (data.writers && record.prop("writers")) record.prop("writers").set(data.writers);
							if (data.actors && record.prop("actors")) record.prop("actors").set(data.actors);
							if (data.genre && record.prop("genre")) record.prop("genre").set(data.genre);
							if (data.language && record.prop("language")) record.prop("language").set(data.language);
						}
						
						this.ui.addToaster({
							title: "Success",
							message: `Found ${data.title} (${data.year || 'N/A'})`,
							dismissible: true,
							autoDestroyTime: 3000
						});
					} else {
						this.ui.addToaster({
							title: "Not found",
							message: "Could not find this item. Try a different search term.",
							dismissible: true,
							autoDestroyTime: 3000
						});
					}
				} catch (error) {
					console.error('[Media Tracker] Search error:', error);
					const errorMessage = error instanceof Error ? error.message : String(error);
					this.ui.addToaster({
						title: "Error",
						message: `Search failed: ${errorMessage}`,
						dismissible: true,
						autoDestroyTime: 5000
					});
				}
			}
		});
	}
	
	/**
	 * Search Open Library API for books
	 * Returns: title, year, author, pages, isbn, publisher, language, genre, description, cover
	 */
	async searchOpenLibrary(title, year = null) {
		// Type guard
		if (typeof title !== 'string') return null;
		try {
			// Open Library search API
			const searchUrl = `https://openlibrary.org/search.json?title=${encodeURIComponent(title)}${year ? `&first_publish_year=${year}` : ''}&limit=1`;
			
			const response = await fetch(searchUrl);
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			
			const data = await response.json();
			
			if (!data.docs || data.docs.length === 0) {
				return null;
			}
			
			const book = data.docs[0];
			const result = {
				title: book.title || title,
				year: book.first_publish_year || year || null,
				author: book.author_name ? (Array.isArray(book.author_name) ? book.author_name.join(', ') : book.author_name) : null,
				pages: book.number_of_pages_median || null,
				isbn: book.isbn ? (Array.isArray(book.isbn) ? book.isbn[0] : book.isbn) : null,
				description: null,
				cover: book.cover_i ? `https://covers.openlibrary.org/b/id/${book.cover_i}-L.jpg` : null,
				publisher: book.publisher ? (Array.isArray(book.publisher) ? book.publisher[0] : book.publisher) : null,
				language: book.language ? (Array.isArray(book.language) ? book.language.map(l => l.toUpperCase()).join(', ') : book.language.toUpperCase()) : null,
				genre: book.subject ? (Array.isArray(book.subject) ? book.subject.slice(0, 3).join(', ') : book.subject) : null
			};
			
			// Try to get description and more details from work details
			if (book.key) {
				try {
					const workUrl = `https://openlibrary.org${book.key}.json`;
					const workResponse = await fetch(workUrl);
					if (workResponse.ok) {
						const workData = await workResponse.json();
						if (workData.description) {
							if (typeof workData.description === 'string') {
								result.description = workData.description;
							} else if (workData.description.value) {
								result.description = workData.description.value;
							}
						}
						// Get more detailed genre/subject info
						if (workData.subjects && !result.genre) {
							result.genre = Array.isArray(workData.subjects) ? workData.subjects.slice(0, 3).join(', ') : workData.subjects;
						}
					}
				} catch (e) {
					// Ignore description fetch errors
				}
			}
			
			return result;
		} catch (error) {
			console.error('[Media Tracker] Open Library API error:', error);
			throw error;
		}
	}
	
	/**
	 * Search OMDB API for movies and TV shows
	 * Returns: title, year, description, cover, genre, writers, actors, language
	 * Movies: director, runtime
	 * TV Shows: network
	 * Note: TV shows don't include creators/seasons/episodes (use TMDb for better TV data)
	 */
	async searchOMDB(title, year = null, type = 'movie') {
		// Type guard
		if (typeof title !== 'string') return null;
		try {
			const config = this.getConfiguration();
			const apiKey = config.custom?.omdb_api_key || 'b76aa056';
			
			// OMDB API
			const searchUrl = `https://www.omdbapi.com/?apikey=${apiKey}&t=${encodeURIComponent(title)}${year ? `&y=${year}` : ''}&type=${type === 'tv' ? 'series' : 'movie'}`;
			
			const response = await fetch(searchUrl);
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			
			const data = await response.json();
			
			if (data.Response === 'False') {
				return null;
			}
			
			const result = {
				title: data.Title || title,
				year: data.Year ? parseInt(data.Year.split('–')[0]) : (year || null), // Take first year if range
				description: data.Plot || null,
				cover: data.Poster && data.Poster !== 'N/A' ? data.Poster : null,
				genre: data.Genre && data.Genre !== 'N/A' ? data.Genre : null,
				writers: data.Writer && data.Writer !== 'N/A' ? data.Writer : null,
				actors: data.Actors && data.Actors !== 'N/A' ? data.Actors : null,
				language: data.Language && data.Language !== 'N/A' ? data.Language : null
			};
			
			if (type === 'movie') {
				result.director = data.Director && data.Director !== 'N/A' ? data.Director : null;
				result.runtime = data.Runtime && data.Runtime !== 'N/A' ? data.Runtime.replace(' min', '') : null;
				result.seasons = null;
				result.episodes = null;
				result.network = null;
				result.creators = null;
			} else if (type === 'tv') {
				result.network = data.Network && data.Network !== 'N/A' ? data.Network : null;
				// Note: OMDB doesn't have a separate "Creator" field for TV shows
				// The creator info is sometimes in the Writer field, but it's not reliable
				// For accurate creators, consider using TMDb API (free) or manual entry
				result.creators = null; // Leave empty - OMDB doesn't reliably provide this
				// Note: OMDB doesn't provide seasons/episodes in basic search
				// These would need to be entered manually or use TMDb API (free, requires API key)
				result.seasons = null;
				result.episodes = null;
				result.director = null;
				result.runtime = null;
			} else {
				result.director = null;
				result.runtime = null;
				result.seasons = null;
				result.episodes = null;
				result.network = null;
				result.creators = null;
			}
			
			// Add book-specific fields as null for movies/TV
			result.author = null;
			result.pages = null;
			result.isbn = null;
			result.publisher = null;
			
			return result;
		} catch (error) {
			console.error('[Media Tracker] OMDB API error:', error);
			throw error;
		}
	}
	
	/**
	 * Search TMDb API for TV shows
	 * Returns: title, year, description, cover, genre, network, seasons, episodes, creators, actors, language
	 * Free API key: https://www.themoviedb.org/settings/api
	 */
	async searchTMDB(title, year = null, type = 'tv') {
		// Type guard
		if (typeof title !== 'string') return null;
		
		try {
			const config = this.getConfiguration();
			const apiKey = config.custom?.tmdb_api_key;
			
			if (!apiKey || apiKey.trim() === '') {
				return null; // No API key configured
			}
			
			// TMDb search API
			const searchUrl = `https://api.themoviedb.org/3/search/tv?api_key=${apiKey}&query=${encodeURIComponent(title)}${year ? `&first_air_date_year=${year}` : ''}&language=en-US`;
			
			const response = await fetch(searchUrl);
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			
			const searchData = await response.json();
			
			if (!searchData.results || searchData.results.length === 0) {
				return null;
			}
			
			// Get the first result
			const tvShow = searchData.results[0];
			const tvId = tvShow.id;
			
			// Get detailed info
			const detailsUrl = `https://api.themoviedb.org/3/tv/${tvId}?api_key=${apiKey}&language=en-US&append_to_response=credits`;
			const detailsResponse = await fetch(detailsUrl);
			
			if (!detailsResponse.ok) {
				// If details fail, use basic search result
				return {
					title: tvShow.name || title,
					year: tvShow.first_air_date ? parseInt(tvShow.first_air_date.split('-')[0]) : (year || null),
					description: tvShow.overview || null,
					cover: tvShow.poster_path ? `https://image.tmdb.org/t/p/w500${tvShow.poster_path}` : null,
					genre: null,
					network: null,
					seasons: null,
					episodes: null,
					creators: null,
					writers: null,
					actors: null,
					language: null
				};
			}
			
			const details = await detailsResponse.json();
			
			// Get creators
			const creators = details.created_by && details.created_by.length > 0
				? details.created_by.map(c => c.name).join(', ')
				: null;
			
			// Get network
			const network = details.networks && details.networks.length > 0
				? details.networks[0].name
				: null;
			
			// Get genres
			const genres = details.genres && details.genres.length > 0
				? details.genres.map(g => g.name).join(', ')
				: null;
			
			// Get number of seasons and episodes
			const seasons = details.number_of_seasons || null;
			const episodes = details.number_of_episodes || null;
			
			// Get language
			const language = details.original_language ? details.original_language.toUpperCase() : null;
			
			// Get cast (first few actors)
			let actors = null;
			if (details.credits && details.credits.cast) {
				actors = details.credits.cast.slice(0, 5).map(a => a.name).join(', ');
			}
			
			const result = {
				title: details.name || tvShow.name || title,
				year: details.first_air_date ? parseInt(details.first_air_date.split('-')[0]) : (year || null),
				description: details.overview || tvShow.overview || null,
				cover: details.poster_path ? `https://image.tmdb.org/t/p/w500${details.poster_path}` : (tvShow.poster_path ? `https://image.tmdb.org/t/p/w500${tvShow.poster_path}` : null),
				genre: genres,
				network: network,
				seasons: seasons,
				episodes: episodes,
				creators: creators,
				writers: null, // TMDb doesn't provide writers in TV details easily
				actors: actors,
				language: language
			};
			
			// Add movie-specific fields as null for TV
			result.director = null;
			result.runtime = null;
			result.author = null;
			result.pages = null;
			result.isbn = null;
			result.publisher = null;
			
			return result;
		} catch (error) {
			console.error('[Media Tracker] TMDb API error:', error);
			throw error;
		}
	}
}
