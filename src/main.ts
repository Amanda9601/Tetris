

/* Inside this file you will use the classes and functions from rx.js
/**
 * to add visuals to the svg element in index.html, animate them, and make them interactive.
 *
 * Study and complete the tasks in observable exercises first to get ideas.
 *
 * Course Notes showing Asteroids in FRP: https://tgdwyer.github.io/asteroids/
 *
 * You will be marked on your functional programming style
 * as well as the functionality that you implement.
 *
 * Document your code!
 */

import "./style.css";

import { fromEvent, interval, merge} from "rxjs";
import { map, filter, scan } from "rxjs/operators";

/** Constants */

// Defines constants that are related to the game's viewport
const Viewport = {
  CANVAS_WIDTH: 200,
  CANVAS_HEIGHT: 400,
  PREVIEW_WIDTH: 160,
  PREVIEW_HEIGHT: 80,
} as const;

// Define other game constants
const Constants = {
  TICK_RATE_MS: 500,
  GRID_WIDTH: 10,
  GRID_HEIGHT: 20,
} as const;


// Calculate the block dimensions based on viewport and gridsize
const Block = {
  WIDTH: Viewport.CANVAS_WIDTH / Constants.GRID_WIDTH,
  HEIGHT: Viewport.CANVAS_HEIGHT / Constants.GRID_HEIGHT,
};

/** User input */

// Key types for user input
type Key = "KeyS" | "KeyA" | "KeyD" | "KeyW" |"KeyR";

// Event types
type Event = "keydown" | "keyup" | "keypress";

// Defining the structure for tetris blocks
type tetrisBlocks = ReadonlyArray<ReadonlyArray<number>>

// the grid cells value 1 as occupied 0 as not occupied
type Grid = 1 | 0;

// Defining the game board structure
type Board = ReadonlyArray<ReadonlyArray<Grid>>;

/**
 * Creating random tetris blocks
 * @returns a random block
 */    
const createRandomBlocks = (): tetrisBlocks => {

  // All the possible blocks
  const blocks: tetrisBlocks[] = [
    [[1, 1, 1, 1]], // I Block
    [[0, 0, 1], [1, 1, 1]], // J Block
    [[1, 0, 0], [1, 1, 1]], // L Block
    [[1, 1], [1, 1]], // O Block
    [[0, 1, 0], [1, 1, 1]], // T Block
    [[0, 1, 1], [1, 1, 0]], // S Block
    [[1, 1, 0], [0, 1, 1]], // Z Block
  ];

  // choosing a random block shape
  const randomIndex = Math.floor(Math.random() * blocks.length);
  return blocks[randomIndex]; // the random block 
}


// Initialise the game board
const initialiseBoard = (): Board => 
  Array.from({ length: Constants.GRID_HEIGHT }, () =>
    Array.from({ length: Constants.GRID_WIDTH }, () => 0)
    );


// Getting the highscore from the local storage 
const getHighScore = () => {
  const highScore = localStorage.getItem('highScore');
  return highScore ? parseInt(highScore) : 0;
};

// Updating the highscore in local storage whenever a new high score is achieved
const updateHighScore = (newScore: number) => {
  const currentHighScore = getHighScore();
  if (newScore > currentHighScore) {
    localStorage.setItem('highScore', newScore.toString());
  }
};

/** State processing */

type State = Readonly<{
  board: Board;
  currBlock: tetrisBlocks;
  currentTickRate: number;
  nextBlock: tetrisBlocks;
  animationX: number;
  animationY: number;
  score: number;
  highScore: number;
}>;

// Initialize the game state
const initialState: State = {
  board: initialiseBoard(),
  currBlock: createRandomBlocks(),
  currentTickRate: Constants.TICK_RATE_MS,
  nextBlock: createRandomBlocks(),
  animationX: Math.floor(Constants.GRID_WIDTH / 2),
  animationY: 0,
  score: 0,
  highScore: getHighScore(),
} as const;



/**
 * Check for collisions for blocks with the canvas boundaries
 * @param s The game state containing animationX, animationY and currBlock
 * @returns boolean
 */
const isCollisionWithCanvas = (s: State): boolean => {
  
  const { animationX, animationY, currBlock } = s; // Extracting needed state properties.
  const blockHeight = currBlock.length;
  const blockWidth = currBlock[0].length;
  

  // Check left and right boundaries 
  if (animationX < 0 || animationX + blockWidth > Constants.GRID_WIDTH) {
    return true;
  }

  // Check bottom boundary
  if (animationY + blockHeight > Constants.GRID_HEIGHT) {
    return true;
  }

  // No collision with any of the boundaries
  return false;
};


/**Check for collisions for existing blocks on the board
 * @param s The game state containing animationX, animationY, currBlock, and board.
 * @returns boolean
 */
const isCollisionWithBlocks = (s: State): boolean => {

  const { animationX, animationY, currBlock, board } = s; // Extracting needed state properties.
  const blockHeight = currBlock.length;
  const blockWidth = currBlock[0].length;

  // Iterate over the current block's shape.
  for (let y = 0; y < blockHeight; y++) {
    for (let x = 0; x < blockWidth; x++) {

      // Check if the current cell in the block is 1 (occupied)
      //and if the corresponding cell on the board is also 1 (occupied)
      if ( currBlock[y][x] === 1 && board[y + animationY] && board[y + animationY][x + animationX] === 1) {
        return true; // Collision detected
      }
    }
  }

  return false;   // No collision detected
};


/**
 * Move the current block within the game board
 * Calculates new state properties based on the specified horizontal and vertical movements
 * 
 * @param s The current game state
 * @param animationMovementX  The horizontal movement value
 * @param animationMovementY  The vertical movement value
 * @returns  {State} Returns a new game state with the updated block position
 */
const moveBlock = (s: State, animationMovementX: number, animationMovementY: number): State => {
  
  // Calculate the new animationX and animationY values based on the movements made
  let newAnimationX = s.animationX + animationMovementX;
  let newAnimationY = s.animationY + animationMovementY;

   // Creating a new game state with the updated block position
  const newState: State = {
    ...s,
    animationX: newAnimationX,
    animationY: newAnimationY,
  };

  return newState;
};

/**
 * Rotate the current block shape within the game board
 * Clones the current block shape then rotates it and updates the game state
 * @param s The current game state.
 * @returns  {State} Returns a new game state with the new rotated block shape
 */
const rotateBlocks = (s: State): State => {
  const { currBlock } = s;

  // Clone the current block shape to avoid modifying the original block
  const newCurrBlock = currBlock.map(row => [...row]);

  // Rotate the cloned block shape 
  const rotatedBlock = rotateMatrix(newCurrBlock);

  // Creating a new game state with the new rotated block shape.
  const newState: State = {
    ...s,
    currBlock: rotatedBlock,
  };

  return newState;
};


/**
 * Rotate a matrix 90 degress clockwise
 * Takes 2D matrix and return a new rotated 2D matrix(90 degrees rotated clockwise)
 * @param matrix The matrix to be rotated
 * @returns Returns a new rotated matrix
 */
const rotateMatrix = (matrix: number[][]): number[][] => {
  const rotated: number[][] = [];

   // Iterate through the original matrix
  for (let col = 0; col < matrix[0].length; col++) {
    const newRow = []; // Initialize an empty array for each new row

    // Iterate through the original matrix rows in reverse order.
    for (let row = matrix.length - 1; row >= 0; row--) {
      newRow.push(matrix[row][col]); // Add the element from the original matrix to the new row.
    }
    rotated.push(newRow); // Add the new row to the rotated matrix.
  }

  return rotated; // Return the rotated matrix.
};



/**
 * Clear full rows in the game board and shift down the rows above them.
 *
 * @param board  The game board that needs to be cleared
 * @returns {[Board, number]} a tuple containing the modified board and the number of rows being cleared
 */
const clearFullRows = (board: Board): [Board, number] => {
  const newBoard = board.map(row => row.slice()); // Create a copy of the board to avoid modifying the original
  let rowsCleared = 0; // A counter for the number of rows cleared

   // Iterate through the rows of the board from bottom to top
  for (let y = Constants.GRID_HEIGHT - 1; y >= 0; y--) {

     // Check if the current row is a full row/all cells equal to 1
    if (newBoard[y].every(cell => cell === 1)) {

      // Clear the full row and shift down the above rows, adding a new empty row at the top
      newBoard.splice(y, 1);
      newBoard.unshift(Array(Constants.GRID_WIDTH).fill(0));

      rowsCleared++; // Increment the count of cleared rows.
      y++; // Recheck the current row as it's now the next row
    }
  }

  //Tuple with modified board and the number of rows cleared being returned
  return [newBoard, rowsCleared];
};


/**
 * Restart action object.
 * Represents an action to trigger a game restart.
 */
const restartAction = { restart: true };


/**
 * Reset the game state to its initial state.
 * Initializes a new game state with the same initial settings and updates the high score
 *
 * @returns {State}  Returns the reset game state.
 */
const resetGame = (): State => {

  // Retrieve the high score from storage or set it to 0.
  const newHighScore = getHighScore();
  
  // Creating a new game state by spreading the properties of the initial state and updating the high score
  return {
    ...initialState,
    highScore: newHighScore,
  };
};


/**
 * Creates an SVG element with the given properties.
 *
 * See https://developer.mozilla.org/en-US/docs/Web/SVG/Element for valid
 * element names and properties.
 *
 * @param namespace Namespace of the SVG element
 * @param name SVGElement name
 * @param props Properties to set on the SVG element
 * @returns SVG element
 */
const createSvgElement = (
  namespace: string | null,
  name: string,
  props: Record<string, string> = {}
) => {
  const elem = document.createElementNS(namespace, name) as SVGElement;
  Object.entries(props).forEach(([k, v]) => elem.setAttribute(k, v));
  return elem;
};


/**
 * This is the function called on page load. Your main game loop
 * should be called here.
 */
export function main() {
  // Canvas elements
  const svg = document.querySelector("#svgCanvas") as SVGGraphicsElement &
    HTMLElement;
  const preview = document.querySelector("#svgPreview") as SVGGraphicsElement &
    HTMLElement;
  const container = document.querySelector("#main") as HTMLElement;


  /**
 * Render the "Game Over" message on the game canvas
 * Creates a visual representation of the "Game Over" message with a white background rectangle
 * and red text, positioning them on the SVG canvas
 */
  const renderGameOver = () => {
    // Create a white rectangle as the background for the text
    const gameOverRect = createSvgElement(svg.namespaceURI, "rect", {
      x: "15",
      y: "120",
      fill: "white",
      height: "48",
      width: "180",
    });
  
    // Create red text for "Game Over"
    const gameOverText = createSvgElement(svg.namespaceURI, "text", {
      x: "26",
      y: "155",
      fill: "red",
      "font-size": "30",
      "text-anchor": "start",
    });
    gameOverText.textContent = "Game Over";
  
    // Append both the rectangle and text to the SVG
    svg.appendChild(gameOverRect);
    svg.appendChild(gameOverText);
  };

  /**
 * Set the attributes for the SVG and preview elements on the game canvas
 * Sets the height and width attributes for both the main game canvas (SVG) and the preview canvas (preview).
 */
  svg.setAttribute("height", `${Viewport.CANVAS_HEIGHT}`);
  svg.setAttribute("width", `${Viewport.CANVAS_WIDTH}`);
  preview.setAttribute("height", `${Viewport.PREVIEW_HEIGHT}`);
  preview.setAttribute("width", `${Viewport.PREVIEW_WIDTH}`);

  // Text fields
  const levelText = document.querySelector("#levelText") as HTMLElement;
  const scoreText = document.querySelector("#scoreText") as HTMLElement;
  const highScoreText = document.querySelector("#highScoreText") as HTMLElement;

  // Create an observable for all keypress events.
  const key$ = fromEvent<KeyboardEvent>(document, "keypress");

  // Function to create an observable for a specific key code.
  const fromKey = (keyCode: Key) =>
    key$.pipe(filter(({ code }) => code === keyCode));


  // Create observables for specific keys (left, right, down, rotate, restart).
  const left$ = fromKey("KeyA");
  const right$ = fromKey("KeyD");
  const down$ = fromKey("KeyS");
  const rotate$ = fromKey("KeyW");
  const restart$ = fromKey("KeyR");

  //Object representing a rotate action to trigger block rotation.
  const rotateAction = { rotateBlock: true };

  // Create the rotateBlock$ observable for "R" key presses
  const rotateBlock$ = rotate$.pipe(map(() => rotateAction));


  /** Determines the rate of time steps */
  const tick$ = interval(Constants.TICK_RATE_MS);

  /**
   * Create a new game board state after clearing full rows and updating game parameters
   *
   * @param s The current game state.
   * @returns {State}  Returns the updated game state.
   */
  const newBoard = (s: State): State => {

    // Clear full rows and get the modified board and the number of rows cleared
    const [clearedBoard, rowsCleared] = clearFullRows(
      tetrisToBlock(s.board, s.currBlock, s.animationX, s.animationY)
    );

    // Calculate the new score by adding the cleared rows to the current score
    const newScore = s.score + rowsCleared;

    // Check if the new score is higher than the current high score
    // to see if update is necessary
    if (newScore > s.highScore) {
      updateHighScore(newScore);
    }

      // Calculate the new horizontal position for the next tetris block.
    const newTetrisX = Math.floor(Constants.GRID_WIDTH / 2) - 1;

     // Return the updated game state with the cleared rows, new blocks, and all the adjusted parameters
    return {
      ...s,
      board: clearedBoard,
      currBlock: s.nextBlock, 
      nextBlock: createRandomBlocks(),
      animationX: newTetrisX,
      animationY: 0,
      score: s.score + rowsCleared,
    };
  };

  /**
   * Convert a tetris block into the game board representation
   * Takes a tetris block and position it on the game board at a specific location
   * It returns a modified game board where the tetris block is added
   *
   * @param board The current game board
   * @param tetrisBlocks The tetris block that need to be added
   * @param x The horizontal position on the game board where the tetris block will be placed
   * @param y The vertical position on the game board where the tetris block will be placed
   * @returns {Board} Returns the modified game board with the tetris block
   */
  const tetrisToBlock = (board: Board, tetrisBlocks: tetrisBlocks, x: number, y: number): Board => {

    // Create a shallow copy of the game board to avoid modifying the original
    const newBoard = board.map(row => row.slice());

    // Loop through the tetriso block's cells and add them to the game board
    for (let i = 0; i < tetrisBlocks.length; i++) {
      for (let j = 0; j < tetrisBlocks[i].length; j++) {

         // Place the tetris cell on the game board at the specified position.
        if (tetrisBlocks[i][j] === 1) {
          newBoard[y + i][x + j] = 1;
        }
      }
    }

     // Return the modified game board with the tetris block added.
    return newBoard;
  };

/**
 * Advancing the game state by one time step
 * one time step in the game, where the current block is moved down,
 * and full rows are cleared if necessary.
 * Updates the game state accordingly
 *
 * @param s The current game state
 * @returns {State}  Returns the updated game state after the time step
 */
const tick = (s: State): State => {

  // Creating a new state object based on the current state, advancing the animationY by 1
  const newState = {
    ...s,
    animationY: s.animationY + 1,
  };

   // Check for full rows and clear full rows after the block has moved
  const [clearedBoard, rowsCleared] = clearFullRows(
    tetrisToBlock(newState.board, newState.currBlock, newState.animationX, newState.animationY)
  );
  
   // Return the updated game state with cleared rows and an updated score.
  return {
    ...newState,
    board: clearedBoard,
    score: newState.score + rowsCleared,
  };
};


 /**
 * Render the current game state to the SVG canvas
 * Updates the visual representation of the game by rendering the game board,
 * the current and next blocks, and handles the game-over conditions
 *
 * @param s The current game state.
 */
  const render = (s: State) => {

     // Clear previous state by removing all child elements from the SVG canvas and preview area.
    while (svg.lastChild) {
      svg.removeChild(svg.lastChild);
    }

    while (preview.firstChild) {
      preview.removeChild(preview.firstChild);
    }
  

    // Render the next block preview
    for (let y = 0; y < s.nextBlock.length; y++) {
      for (let x = 0; x < s.nextBlock[y].length; x++) {
        if (s.nextBlock[y][x] === 1) {

           // Create and append a rectangle representing the next block in the preview area
          const nextBlockPreview = createSvgElement(preview.namespaceURI, "rect", {
            height: `${Block.HEIGHT}`,
            width: `${Block.WIDTH}`,
            x: `${Block.WIDTH * x}`,
            y: `${Block.HEIGHT * y}`,
            style: `fill: green;`,
          });
          preview.appendChild(nextBlockPreview);
        }
      }
    }

   
    // Render the current block on the game board
    for (let y = 0; y < s.currBlock.length; y++) {
      for (let x = 0; x < s.currBlock[y].length; x++) {
        const cellValue = s.currBlock[y][x];
        if (cellValue !== 0 && x + s.animationX >= 0 && x + s.animationX < Constants.GRID_WIDTH &&
        y + s.animationY >= 0 && y + s.animationY < Constants.GRID_HEIGHT &&
        s.board[y + s.animationY][x + s.animationX] === 0) {  

          // Create and append a rectangle for each cell of the current block
          const block = createSvgElement(svg.namespaceURI, "rect", {
            height: `${Block.HEIGHT}`,
            width: `${Block.WIDTH}`,
            x: `${Block.WIDTH * (x + s.animationX)}`,
            y: `${Block.HEIGHT * (y + s.animationY)}`,
            style: `fill: green;`,
          });
          svg.appendChild(block);
        }
      }
    }
  

    // Render the existing blocks on the game board
    for (let y = 0; y < Constants.GRID_HEIGHT; y++) {
      for (let x = 0; x < Constants.GRID_WIDTH; x++) {
        const cellValue = s.board[y][x];
        if (cellValue !== 0) {

          // Create and append a rectangle for each cell of the game board
          const block = createSvgElement(svg.namespaceURI, "rect", {
            height: `${Block.HEIGHT}`,
            width: `${Block.WIDTH}`,
            x: `${Block.WIDTH * x}`,
            y: `${Block.HEIGHT * y}`,
            style: `fill: green;`,
          });
          svg.appendChild(block);
        }
      }
    }

   // Check for game-over condition by examining the top rows of the game board.
    const topRowsToCheck = 3;

    if (s.board.slice(0, topRowsToCheck).some(row => row.some(cell => cell === 1))) {
      // Display the game over and reset the game if any block in the top rows is occupied
      renderGameOver();
      return resetGame();
    }

    // Display the current score and high score.
    scoreText.textContent = `${s.score}`;
    highScoreText.textContent = `${getHighScore()}`;

  };

// Merge different observables to create the main game logic source$
const source$ = merge(
  tick$.pipe(map(() => ({ animationMovementX: 0, animationMovementY: 1 }))), // Move block down
  left$.pipe(map(() => ({ animationMovementX: -1, animationMovementY: 0 }))), // Move block left
  right$.pipe(map(() => ({ animationMovementX: 1, animationMovementY: 0 }))),  // Move block right
  down$.pipe(map(() => ({ animationMovementX: 0, animationMovementY: 1 }))), // Move block down
  rotateBlock$.pipe(map(() => ({ rotateBlock: true }))), // Include block rotation
  restart$.pipe(map(() => restartAction)), // Restart the game
  
)
  .pipe(
    scan(
      (s: State, action: { animationMovementX?: number; animationMovementY?: number; rotateBlock?: boolean; restart?: boolean }): State => {
        const { animationMovementX, animationMovementY, rotateBlock, restart } = action;

        if (rotateBlock) {
           // Bblock rotation using the rotateBlocks function
          const newState = rotateBlocks(s);
          if (isCollisionWithCanvas(newState) || isCollisionWithBlocks(newState)) {
            return newBoard(s); // Handle collision by creating a new board/block
          }
          return newState;
        }

        if (restart) {
          return resetGame(); // Reset the game state
        }

        // Handle other movements (left, right, down)
        const newState = moveBlock(s, animationMovementX || 0, animationMovementY || 0);
        if (isCollisionWithCanvas(newState) || isCollisionWithBlocks(newState)) {
          return newBoard(s); // Handle collision by creating a new board/block
        }

        return newState;
      },
      initialState
    )
  )
  .subscribe((s: State) => {
    render(s); // Render the updated game state


  });

 }


// The following simply runs your main function on window load.  Make sure to leave it in place.
if (typeof window !== "undefined") {
  window.onload = () => {
    main();
  };
}










